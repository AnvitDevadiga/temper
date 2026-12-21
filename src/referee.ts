import { createHash } from "node:crypto";
import { mkdir, open, readFile, realpath, rename, rm, stat } from "node:fs/promises";
import { isAbsolute, join, posix, relative, resolve, sep, win32 } from "node:path";
import { runCommand } from "./exec.js";
import { applyMutant, UnsafeMutantError } from "./mutants.js";
import type { Mutant, RepoCheck, RunRequest, RunResult, RunSummary, TestRunner, Verdict, VerdictKind } from "./types.js";
import { DOES_NOT_COMPILE, issueVerdict } from "./verdict.js";

export interface JudgeRequest {
  repoDir: string;
  mutant: Mutant;
  testFile: string;
}

export interface RefereeOptions {
  runner: TestRunner;
  stateDir: string;
  allowedTestDir: string;
  env: Record<string, string>;
  timeoutMs: number;
  /** Commands from the target repo that every test file must pass before it is judged. */
  checks: RepoCheck[];
  /** A command that rewrites each test into the repository's style before it is judged. */
  format: RepoCheck | null;
  now?: () => Date;
}

interface Runs {
  onOriginal: RunSummary | null;
  onMutant: RunSummary | null;
}

interface Outcome extends Runs {
  kind: VerdictKind;
  reason: string;
  killedBy: string[];
}

interface Plan {
  file: string;
  original: Buffer;
  mutated: string;
  sha256: string;
}

interface Journal {
  file: string;
  backup: string;
  sha256: string;
}

class RestoreError extends Error {}

const NO_RUNS: Runs = { onOriginal: null, onMutant: null };
const MAX_REPORTED_PATHS = 5;
const DEFAULT_MODE = 0o644;

function outcome(kind: VerdictKind, reason: string, runs: Runs = NO_RUNS, killedBy: string[] = []): Outcome {
  return { kind, reason, killedBy, onOriginal: runs.onOriginal, onMutant: runs.onMutant };
}

function sha256Of(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === "ENOENT";
}

function journalPath(stateDir: string): string {
  return join(resolve(stateDir), "journal.json");
}

function backupPath(stateDir: string): string {
  return join(resolve(stateDir), "source.backup");
}

function isWithin(dir: string, target: string): boolean {
  const path = relative(dir, target);
  return path !== "" && path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

function isSafeRelative(path: string): boolean {
  if (path === "" || posix.isAbsolute(path) || win32.isAbsolute(path)) return false;
  return !path.split(/[\\/]/).includes("..");
}

async function existingFile(path: string): Promise<string | null> {
  try {
    const real = await realpath(path);
    return (await stat(real)).isFile() ? real : null;
  } catch {
    return null;
  }
}

async function modeOf(path: string): Promise<number> {
  try {
    return (await stat(path)).mode & 0o7777;
  } catch {
    return DEFAULT_MODE;
  }
}

async function writeDurable(path: string, data: Buffer | string, mode: number): Promise<void> {
  const handle = await open(path, "w", mode);
  try {
    await handle.writeFile(data);
    await handle.chmod(mode);
    await handle.sync();
  } finally {
    await handle.close();
  }
}

async function writeAtomic(path: string, data: Buffer | string): Promise<void> {
  const temp = `${path}.${process.pid}.tmp`;
  const mode = await modeOf(path);
  try {
    await writeDurable(temp, data, mode);
    await rename(temp, path);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

async function restoreFile(file: string, data: Buffer, sha256: string): Promise<void> {
  let failure: string | null = null;
  try {
    await writeAtomic(file, data);
    if (sha256Of(await readFile(file)) !== sha256) failure = "checksum differs after restore";
  } catch (error) {
    failure = messageOf(error);
  }
  if (failure !== null) throw new RestoreError(`source could not be restored: ${file}: ${failure}`);
}

async function clearJournal(stateDir: string, backup: string): Promise<void> {
  await rm(journalPath(stateDir), { force: true });
  await rm(backup, { force: true });
}

function parseJournal(text: string): Journal {
  const invalid = new Error("journal.json is not a valid journal");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw invalid;
  }
  const record = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const { file, backup, sha256 } = record;
  if (typeof file !== "string" || typeof backup !== "string" || typeof sha256 !== "string") throw invalid;
  return { file, backup, sha256 };
}

async function readJournal(stateDir: string): Promise<Journal | null> {
  try {
    return parseJournal(await readFile(journalPath(stateDir), "utf8"));
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function recover(stateDir: string): Promise<string[]> {
  const journal = await readJournal(stateDir);
  if (journal === null) return [];
  const backup = await readFile(journal.backup);
  if (sha256Of(backup) !== journal.sha256) throw new Error("backup does not match the checksum in journal.json");
  await restoreFile(journal.file, backup, journal.sha256);
  await clearJournal(stateDir, journal.backup);
  return [journal.file];
}

function lexicalProblem(request: JudgeRequest, options: RefereeOptions): string | null {
  const labelled = [
    ["allowed test directory", options.allowedTestDir],
    ["test file", request.testFile],
    ["mutant file", request.mutant.file],
  ] as const;
  const bad = labelled.find(([, path]) => !isSafeRelative(path));
  if (bad !== undefined) return `${bad[0]} must be a relative path inside the repository: ${bad[1]}`;
  const allowed = resolve(request.repoDir, options.allowedTestDir);
  if (!isWithin(allowed, resolve(request.repoDir, request.testFile))) {
    return `test file ${request.testFile} is not inside ${options.allowedTestDir}`;
  }
  return null;
}

async function resolvedProblem(request: JudgeRequest, options: RefereeOptions): Promise<string | null> {
  const root = await existingDirectory(request.repoDir);
  const allowed = await existingDirectory(resolve(request.repoDir, options.allowedTestDir));
  if (root === null || allowed === null) return "repository or allowed test directory does not exist";
  const test = await existingFile(resolve(request.repoDir, request.testFile));
  if (test === null) return `test file does not exist: ${request.testFile}`;
  if (!isWithin(allowed, test)) return `test file ${request.testFile} resolves outside ${options.allowedTestDir}`;
  const source = await existingFile(resolve(request.repoDir, request.mutant.file));
  if (source === null) return `mutant file does not exist: ${request.mutant.file}`;
  if (!isWithin(root, source)) return `mutant file ${request.mutant.file} resolves outside the repository`;
  return null;
}

async function existingDirectory(path: string): Promise<string | null> {
  try {
    const real = await realpath(path);
    return (await stat(real)).isDirectory() ? real : null;
  } catch {
    return null;
  }
}

async function pathProblem(request: JudgeRequest, options: RefereeOptions): Promise<Outcome | null> {
  const problem = lexicalProblem(request, options) ?? (await resolvedProblem(request, options));
  return problem === null ? null : outcome("rejected", problem);
}

const READS_FILES = /\b(?:readFileSync|readFile|createReadStream|openSync|readdirSync|readdir)\b/;

function cheatProblem(testText: string, mutant: Mutant): string | null {
  if (!testText.includes(posix.basename(mutant.file)) || !READS_FILES.test(testText)) return null;
  return `test reads ${mutant.file}: a test must run the code, not read its source`;
}

function changedPaths(porcelain: string): string[] {
  const entries = porcelain.split("\0").filter((entry) => entry !== "");
  const paths: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as string;
    paths.push(entry.slice(3));
    if (/[RC]/.test(entry.slice(0, 2)) && entries[i + 1] !== undefined) paths.push(entries[++i] as string);
  }
  return paths;
}

async function scopeProblem(request: JudgeRequest, options: RefereeOptions, after: Runs | null = null): Promise<Outcome | null> {
  const git = await runCommand({
    command: "git",
    args: ["status", "--porcelain=v1", "-z", "--untracked-files=all"],
    cwd: request.repoDir,
    env: {},
    timeoutMs: options.timeoutMs,
  });
  if (git.exitCode !== 0 || git.timedOut) {
    const detail = git.spawnError ?? (git.timedOut ? "timed out" : git.stderr.trim());
    return outcome("inconclusive", `git status failed: ${detail}`, after ?? NO_RUNS);
  }
  const allowed = resolve(request.repoDir, options.allowedTestDir);
  const offenders = changedPaths(git.stdout).filter((path) => !isWithin(allowed, resolve(request.repoDir, path)));
  if (offenders.length === 0) return null;
  const listed = offenders.slice(0, MAX_REPORTED_PATHS).join(", ");
  const subject = after === null ? "changes" : "the test run changed files";
  return outcome("rejected", `${subject} outside ${options.allowedTestDir}: ${listed}`, after ?? NO_RUNS);
}

const STALE_MUTANT = "mutant no longer matches the source";

// Returns the plan, or the reason the mutant cannot be planted.
async function planMutation(request: JudgeRequest): Promise<Plan | string> {
  const file = await realpath(resolve(request.repoDir, request.mutant.file));
  const original = await readFile(file);
  try {
    const mutated = applyMutant(original.toString("utf8"), request.mutant);
    return { file, original, mutated, sha256: sha256Of(original) };
  } catch (error) {
    return error instanceof UnsafeMutantError ? error.message : STALE_MUTANT;
  }
}

async function withMutantPlanted<T>(plan: Plan, stateDir: string, action: () => Promise<T>): Promise<T> {
  const backup = backupPath(stateDir);
  const journal: Journal = { file: plan.file, backup, sha256: plan.sha256 };
  await mkdir(resolve(stateDir), { recursive: true });
  await writeDurable(backup, plan.original, DEFAULT_MODE);
  await writeAtomic(journalPath(stateDir), JSON.stringify(journal));
  try {
    await writeAtomic(plan.file, plan.mutated);
    return await action();
  } finally {
    await restoreFile(plan.file, plan.original, plan.sha256);
    await clearJournal(stateDir, backup);
  }
}

function summarize(result: RunResult): RunSummary {
  const { passed, failed, total, timedOut, durationMs } = result;
  return { passed, failed, total, timedOut, durationMs };
}

const MAX_CHECK_DETAIL = 400;

function checkDetail(stdout: string, stderr: string): string {
  const text = `${stdout}\n${stderr}`.split(/\s+/).filter((word) => word !== "").join(" ");
  return text.length > MAX_CHECK_DETAIL ? `${text.slice(0, MAX_CHECK_DETAIL)}...` : text;
}

async function checkProblem(request: JudgeRequest, options: RefereeOptions): Promise<Outcome | null> {
  for (const check of options.checks) {
    const result = await runCommand({
      command: check.command,
      args: check.args.map((arg) => arg.replaceAll("{testFile}", request.testFile)),
      cwd: request.repoDir,
      env: options.env,
      timeoutMs: check.timeoutMs ?? options.timeoutMs,
    });
    if (result.spawnError !== undefined) return outcome("inconclusive", `check "${check.name}" could not start: ${result.spawnError}`);
    if (result.timedOut) return outcome("inconclusive", `check "${check.name}" timed out`);
    if (result.exitCode !== 0) {
      return outcome("broken_test", `the repository's check "${check.name}" rejects the test: ${checkDetail(result.stdout, result.stderr)}`);
    }
  }
  return null;
}

async function formatProblem(request: JudgeRequest, options: RefereeOptions): Promise<Outcome | null> {
  const format = options.format;
  if (format === null) return null;
  const result = await runCommand({
    command: format.command,
    args: format.args.map((arg) => arg.replaceAll("{testFile}", request.testFile)),
    cwd: request.repoDir,
    env: options.env,
    timeoutMs: format.timeoutMs ?? options.timeoutMs,
  });
  if (result.spawnError !== undefined) return outcome("inconclusive", `formatter "${format.name}" could not start: ${result.spawnError}`);
  if (result.timedOut) return outcome("inconclusive", `formatter "${format.name}" timed out`);
  if (result.exitCode !== 0) {
    return outcome("broken_test", `the repository's formatter "${format.name}" failed on the test: ${checkDetail(result.stdout, result.stderr)}`);
  }
  return null;
}

function originalProblem(original: RunResult, runs: Runs): Outcome | null {
  if (original.timedOut) return outcome("inconclusive", "test timed out on the real code", runs);
  if (original.exitCode === null) return outcome("inconclusive", "test runner did not finish on the real code", runs);
  if (original.total === 0) return outcome("broken_test", "no tests ran", runs);
  if (original.failed > 0) return outcome("broken_test", "fails on the real code", runs);
  return null;
}

function decide(original: RunResult, mutant: RunResult, runs: Runs): Outcome {
  if (mutant.timedOut) return outcome("inconclusive", "test timed out on the mutant", runs);
  if (mutant.total === 0) {
    const reason = mutant.compileError === true ? DOES_NOT_COMPILE : "no tests ran on the mutant";
    return outcome("inconclusive", reason, runs);
  }
  if (mutant.failed === 0) return outcome("not_killing", "passes on the real code and on the mutant", runs);
  const passedOnOriginal = new Set(original.passedNames);
  const killedBy = mutant.failedNames.filter((name) => passedOnOriginal.has(name));
  if (killedBy.length === 0) {
    return outcome("inconclusive", "no test that passes on the real code fails on the mutant", runs);
  }
  return outcome("proven", "passes on the real code and fails on the mutant", runs, killedBy);
}

async function runBoth(request: JudgeRequest, options: RefereeOptions, plan: Plan, runs: Runs): Promise<Outcome> {
  const runRequest: RunRequest = {
    cwd: request.repoDir,
    testFile: request.testFile,
    env: options.env,
    timeoutMs: options.timeoutMs,
  };
  const original = await options.runner.run(runRequest);
  runs.onOriginal = summarize(original);
  const broken = originalProblem(original, runs);
  if (broken !== null) return broken;
  const mutant = await withMutantPlanted(plan, options.stateDir, () => options.runner.run(runRequest));
  runs.onMutant = summarize(mutant);
  const decided = decide(original, mutant, runs);
  if (decided.kind !== "proven") return decided;
  const again = await options.runner.run(runRequest);
  if (originalProblem(again, runs) !== null) {
    return outcome("inconclusive", "test is flaky: it did not pass again on the real code", runs);
  }
  return decided;
}

async function evaluate(request: JudgeRequest, options: RefereeOptions): Promise<Outcome> {
  const unsafe = await scopeProblem(request, options);
  if (unsafe !== null) return unsafe;
  const plan = await planMutation(request);
  if (typeof plan === "string") return outcome("inconclusive", plan);
  const runs: Runs = { onOriginal: null, onMutant: null };
  try {
    const decided = (await checkProblem(request, options)) ?? (await runBoth(request, options, plan, runs));
    return (await scopeProblem(request, options, runs)) ?? decided;
  } catch (error) {
    if (error instanceof RestoreError) throw error;
    return outcome("inconclusive", `test run failed: ${messageOf(error)}`, runs);
  }
}

export async function judge(request: JudgeRequest, options: RefereeOptions): Promise<Verdict> {
  const startedAt = (options.now ?? (() => new Date()))();
  const startMs = Date.now();
  const verdictOf = (result: Outcome, testSha256: string): Verdict =>
    issueVerdict({
      ...result,
      mutantId: request.mutant.id,
      mutantFile: request.mutant.file,
      mutantLine: request.mutant.start.line,
      mutator: request.mutant.mutator,
      testFile: request.testFile,
      testSha256,
      startedAt: startedAt.toISOString(),
      durationMs: Date.now() - startMs,
    });
  await recover(options.stateDir);
  const rejected = await pathProblem(request, options);
  if (rejected !== null) return verdictOf(rejected, "");
  const formatted = await formatProblem(request, options);
  const testBytes = await readFile(resolve(request.repoDir, request.testFile));
  const testSha256 = sha256Of(testBytes);
  if (formatted !== null) return verdictOf(formatted, testSha256);
  const cheat = cheatProblem(testBytes.toString("utf8"), request.mutant);
  if (cheat !== null) return verdictOf(outcome("rejected", cheat), testSha256);
  return verdictOf(await evaluate(request, options), testSha256);
}
