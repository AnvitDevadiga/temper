#!/usr/bin/env node
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { type TemperConfig, loadConfig } from "./config.js";
import { CrewBusyError, type CrewSummary, type StopReason, runCrew } from "./crew.js";
import type { ExecResult } from "./exec.js";
import { Ledger } from "./ledger.js";
import { type PublishSummary, type PullRecord, runPublish } from "./publish.js";
import { type RefereeOptions, judge, recover } from "./referee.js";
import { buildReport, loadReportInput, resultSection } from "./report.js";
import { RunLog, readLog } from "./runlog.js";
import { createJestRunner } from "./runner-jest.js";
import { type Check, installTooling, preflight, runScout } from "./scout.js";
import type { Mutant, MutationScore } from "./types.js";
import { type WriterOptions, createWriter, writerPreflight } from "./writer.js";

export interface Io {
  out(text: string): void;
  err(text: string): void;
}

class UsageError extends Error {}

interface RunRecord {
  runId: string;
  startedAt: string;
}

export interface Deps {
  preflight: typeof preflight;
  installTooling: typeof installTooling;
  runScout: typeof runScout;
  judge: typeof judge;
  recover: typeof recover;
  createJestRunner: typeof createJestRunner;
  runCrew: typeof runCrew;
  createWriter: typeof createWriter;
  writerPreflight: typeof writerPreflight;
  runPublish: typeof runPublish;
}

interface Flags {
  config: string | undefined;
  mutant: string | undefined;
  test: string | undefined;
  ledger: string | undefined;
  runId: string | undefined;
  hours: string | undefined;
  maxMutants: string | undefined;
  maxPrs: string | undefined;
  out: string | undefined;
  fresh: boolean;
  retryBlocked: boolean;
}

type Handler = (flags: Flags, io: Io, deps: Deps) => Promise<number>;

const DEFAULT_CONFIG = "temper.config.json";
const LEDGER_FILE = "receipts.jsonl";
const SCOUT_FILE = "scout.json";
const AFTER_DIR = "after";
const UNKNOWN_RUN = "unknown-run";
const DEFAULT_RUN_ID = "manual";
const LIST_LIMIT = 10;
const USAGE_EXIT = 64;
const NOT_PROVEN_EXIT = 2;
const RUN_FILE = "run.json";
const LOCK_FILE = "crew.lock";
const SUMMARY_FILE = "crew-summary.json";
const STATUS_LOG_LINES = 5;
const SIGNAL_EXIT = 130;
const STOP_EXIT: Record<StopReason, number> = {
  finished: 0,
  max_mutants: 0,
  deadline: 0,
  provider_unavailable: 1,
  too_many_errors: 1,
  aborted: SIGNAL_EXIT,
};

const USAGE = [
  "usage: temper <command> [options]",
  "",
  "commands:",
  "  preflight          check the target repo, test runner and Stryker",
  "  install-tooling    install Stryker into the target repo",
  "  scout              run Stryker and rank surviving mutants",
  "  rescore            run Stryker again into <stateDir>/after and score it",
  "  report             write the morning report as markdown",
  "  judge              judge one test against one mutant",
  "  recover            restore a source file left mutated by an interrupted run",
  "  verify             check the receipt ledger's hash chain",
  "  run                run the crew: write, judge and record surviving mutants",
  "  publish            open a pull request per proven test and merge it after the checks pass",
  "  status             show the last run, crew activity and the ledger",
  "  help               show this message",
  "",
  "options:",
  "  --config <path>    config file (default: temper.config.json)",
  "  --mutant <id>      mutant to judge (judge)",
  "  --test <path>      test file relative to the repo (judge)",
  "  --ledger <path>    receipt ledger (judge, verify)",
  "  --run-id <id>      run id recorded on the receipt (judge)",
  "  --new              start a new run id instead of resuming (run)",
  "  --hours <number>   stop after this many hours (run)",
  "  --max-mutants <n>  stop after this many mutants (run)",
  "  --max-prs <n>      stop after this many pull requests (publish)",
  "  --retry-blocked    check pull requests that were blocked again (publish)",
  "  --out <path>       report file (report)",
].join("\n");

const OPTIONS = {
  config: { type: "string" },
  mutant: { type: "string" },
  test: { type: "string" },
  ledger: { type: "string" },
  "run-id": { type: "string" },
  hours: { type: "string" },
  "max-mutants": { type: "string" },
  "max-prs": { type: "string" },
  out: { type: "string" },
  new: { type: "boolean" },
  "retry-blocked": { type: "boolean" },
} as const;

const DEFAULT_DEPS: Deps = {
  preflight,
  installTooling,
  runScout,
  judge,
  recover,
  createJestRunner,
  runCrew,
  createWriter,
  writerPreflight,
  runPublish,
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function parseFlags(args: string[]): Flags {
  const { values } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  return {
    config: values.config,
    mutant: values.mutant,
    test: values.test,
    ledger: values.ledger,
    runId: values["run-id"],
    hours: values.hours,
    maxMutants: values["max-mutants"],
    maxPrs: values["max-prs"],
    out: values.out,
    fresh: values.new ?? false,
    retryBlocked: values["retry-blocked"] ?? false,
  };
}

function configPath(flags: Flags): string {
  return flags.config ?? DEFAULT_CONFIG;
}

function checkLine(check: Check): string {
  return `${check.status.padEnd(4)}  ${check.name}  ${check.detail}`;
}

function execOutcome(exec: ExecResult): string {
  if (exec.timedOut) return "timed out";
  if (exec.spawnError !== undefined) return `could not start: ${exec.spawnError}`;
  return `exit code ${exec.exitCode ?? exec.signal}`;
}

function findMutant(mutants: Mutant[], id: string): Mutant {
  const mutant = mutants.find((candidate) => candidate.id === id);
  if (mutant === undefined) throw new Error(`unknown mutant id: ${id}`);
  return mutant;
}

async function readScoutMutants(stateDir: string): Promise<Mutant[]> {
  const path = requireScout(stateDir);
  const parsed = JSON.parse(await readFile(path, "utf8")) as { mutants?: Mutant[] };
  if (!Array.isArray(parsed.mutants)) throw new Error(`${path} has no mutants list`);
  return parsed.mutants;
}

const runPreflight: Handler = async (flags, io, deps) => {
  const report = await deps.preflight(loadConfig(configPath(flags)));
  for (const check of report.checks) io.out(checkLine(check));
  return report.ok ? 0 : 1;
};

const runInstall: Handler = async (flags, io, deps) => {
  const exec = await deps.installTooling(loadConfig(configPath(flags)));
  io.out(`install-tooling: ${execOutcome(exec)}`);
  return exec.exitCode === 0 && !exec.timedOut ? 0 : 1;
};

async function scoutPreflightPasses(config: TemperConfig, io: Io, deps: Deps): Promise<boolean> {
  const report = await deps.preflight(config);
  if (!report.ok) {
    for (const check of report.checks.filter((candidate) => candidate.status === "fail")) io.out(checkLine(check));
  }
  return report.ok;
}

function scoreLine(score: MutationScore): string {
  return `mutation score ${score.score}% (${score.killed + score.timeout} of ${score.valid} caught)`;
}

const runScoutCommand: Handler = async (flags, io, deps) => {
  const config = loadConfig(configPath(flags));
  if (!(await scoutPreflightPasses(config, io, deps))) return 1;
  const result = await deps.runScout(config);
  io.out(scoreLine(result.score));
  io.out(`surviving mutants: ${result.ranked.length}`);
  for (const mutant of result.ranked.slice(0, LIST_LIMIT)) {
    io.out(`${mutant.id}  ${mutant.mutator}  ${mutant.file}:${mutant.start.line}`);
  }
  return 0;
};

const runRescore: Handler = async (flags, io, deps) => {
  const config = loadConfig(configPath(flags));
  if (!(await scoutPreflightPasses(config, io, deps))) return 1;
  const result = await deps.runScout({ ...config, stateDir: join(config.stateDir, AFTER_DIR) });
  io.out(scoreLine(result.score));
  io.out(`surviving mutants: ${result.ranked.length}`);
  return 0;
};

const runReport: Handler = async (flags, io) => {
  const config = loadConfig(configPath(flags));
  const input = loadReportInput(config);
  const markdown = buildReport(input);
  const path = flags.out ?? join(config.runsDir, `${input.runId ?? UNKNOWN_RUN}-report.md`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, markdown);
  io.out(`report written to ${path}`);
  for (const line of resultSection(markdown)) io.out(line);
  return 0;
};

const runJudge: Handler = async (flags, io, deps) => {
  if (flags.mutant === undefined || flags.test === undefined) {
    io.err("judge requires --mutant <id> and --test <path>");
    return USAGE_EXIT;
  }
  const config = loadConfig(configPath(flags));
  const mutant = findMutant(await readScoutMutants(config.stateDir), flags.mutant);
  await deps.recover(config.stateDir);
  const verdict = await deps.judge(
    { repoDir: config.repoDir, mutant, testFile: flags.test },
    refereeOptions(config, deps),
  );
  const ledger = new Ledger(flags.ledger ?? join(config.stateDir, LEDGER_FILE));
  const receipt = ledger.append(verdict, flags.runId ?? DEFAULT_RUN_ID);
  io.out(`${verdict.kind}: ${verdict.reason}`);
  io.out(`receipt seq ${receipt.seq} hash ${receipt.hash}`);
  return verdict.kind === "proven" ? 0 : NOT_PROVEN_EXIT;
};

const runRecover: Handler = async (flags, io, deps) => {
  const restored = await deps.recover(loadConfig(configPath(flags)).stateDir);
  if (restored.length === 0) io.out("nothing to recover");
  for (const file of restored) io.out(`restored ${file}`);
  return 0;
};

const runVerify: Handler = async (flags, io) => {
  const ledger = new Ledger(flags.ledger ?? join(loadConfig(configPath(flags)).stateDir, LEDGER_FILE));
  const { ok, count, brokenAt } = ledger.verify();
  const receipts = ledger.read();
  io.out(ok ? "ok" : `broken at receipt ${brokenAt}`);
  io.out(`receipts ${count}`);
  io.out(`head ${receipts[receipts.length - 1]?.hash ?? "none"}`);
  return ok ? 0 : 1;
};

function requireScout(stateDir: string): string {
  const path = join(stateDir, SCOUT_FILE);
  if (!existsSync(path)) throw new Error(`scout.json not found at ${path}; run temper scout first`);
  return path;
}

function readJsonFile(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}

function readRunRecord(path: string): RunRecord | undefined {
  const parsed = readJsonFile(path) as Partial<RunRecord> | undefined;
  return typeof parsed?.runId === "string" && typeof parsed.startedAt === "string"
    ? { runId: parsed.runId, startedAt: parsed.startedAt }
    : undefined;
}

function newRunId(now: Date): string {
  const stamp = now.toISOString().replace(/\.\d+Z$/, "").replace(/[-:]/g, "");
  return `run-${stamp.slice(0, 8)}-${stamp.slice(9)}`;
}

async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temp, path);
}

async function resolveRun(stateDir: string, fresh: boolean): Promise<RunRecord> {
  const path = join(stateDir, RUN_FILE);
  const existing = fresh ? undefined : readRunRecord(path);
  if (existing !== undefined) return existing;
  const now = new Date();
  const record: RunRecord = { runId: newRunId(now), startedAt: now.toISOString() };
  await writeJsonAtomic(path, record);
  return record;
}

function positiveNumber(text: string | undefined, flag: string): number | undefined {
  if (text === undefined) return undefined;
  const value = Number(text);
  if (text.trim() === "" || !Number.isFinite(value) || value <= 0) {
    throw new UsageError(`${flag} must be a positive number`);
  }
  return value;
}

function withCrewOverrides(config: TemperConfig, flags: Flags): TemperConfig {
  const maxHours = positiveNumber(flags.hours, "--hours");
  const maxMutants = positiveNumber(flags.maxMutants, "--max-mutants");
  if (maxMutants !== undefined && !Number.isInteger(maxMutants)) {
    throw new UsageError("--max-mutants must be an integer");
  }
  const crew = {
    ...config.crew,
    maxHours: maxHours ?? config.crew.maxHours,
    maxMutants: maxMutants ?? config.crew.maxMutants,
  };
  return { ...config, crew };
}

function writerOptions(config: TemperConfig): WriterOptions {
  return { ...config.crew.writer, stateDir: config.stateDir };
}

function refereeOptions(config: TemperConfig, deps: Deps): RefereeOptions {
  return {
    runner: deps.createJestRunner(),
    stateDir: config.stateDir,
    allowedTestDir: config.allowedTestDir,
    env: config.env,
    timeoutMs: config.testTimeoutMs,
    checks: config.checks,
    format: config.format,
  };
}

async function preflightPasses(config: TemperConfig, io: Io, deps: Deps): Promise<boolean> {
  const report = await deps.preflight(config);
  const checks = [...report.checks, ...(await deps.writerPreflight(writerOptions(config)))];
  for (const check of checks) io.out(checkLine(check));
  return checks.every((check) => check.status !== "fail");
}

function installStopHandlers(controller: AbortController, io: Io): () => void {
  let signals = 0;
  const onSignal = (): void => {
    signals += 1;
    if (signals > 1) process.exit(SIGNAL_EXIT);
    io.err("stopping after the current mutant; send another signal to exit now");
    controller.abort();
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);
  return () => {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
  };
}

function ledgerLines(ledger: Ledger): string[] {
  const receipts = ledger.read();
  const { ok, brokenAt } = ledger.verify();
  return [
    `ledger length ${receipts.length}`,
    `ledger head ${receipts[receipts.length - 1]?.hash ?? "none"}`,
    `ledger verify ${ok ? "ok" : `broken at receipt ${brokenAt}`}`,
  ];
}

function summaryLines(summary: CrewSummary, ledger: Ledger, logPath: string): string[] {
  const { counts, tokens } = summary;
  return [
    `stop reason: ${summary.stopReason}`,
    `proven: ${counts.proven}`,
    `gave up: ${counts.gaveUp}`,
    `errored: ${counts.errored}`,
    `remaining: ${counts.remaining}`,
    `tokens in ${tokens.input} out ${tokens.output}`,
    `steps replayed ${summary.replayedSteps} fresh ${summary.freshSteps}`,
    ...ledgerLines(ledger),
    `run log: ${logPath}`,
  ];
}

async function executeCrew(
  config: TemperConfig,
  run: RunRecord,
  signal: AbortSignal,
  io: Io,
  deps: Deps,
): Promise<number> {
  const ledger = new Ledger(join(config.stateDir, LEDGER_FILE));
  const logPath = join(config.runsDir, `${run.runId}.log`);
  const summary = await deps.runCrew({
    config,
    writer: deps.createWriter(writerOptions(config)),
    referee: refereeOptions(config, deps),
    ledger,
    log: new RunLog(logPath),
    runId: run.runId,
    signal,
  });
  for (const line of summaryLines(summary, ledger, logPath)) io.out(line);
  return STOP_EXIT[summary.stopReason];
}

async function ensureScout(config: TemperConfig, io: Io, deps: Deps): Promise<boolean> {
  if (existsSync(join(config.stateDir, SCOUT_FILE))) return true;
  io.out("scout.json not found; running the Scout first");
  if (!(await scoutPreflightPasses(config, io, deps))) return false;
  const result = await deps.runScout(config);
  io.out(scoreLine(result.score));
  io.out(`surviving mutants: ${result.ranked.length}`);
  return true;
}

const runCrewCommand: Handler = async (flags, io, deps) => {
  const config = withCrewOverrides(loadConfig(configPath(flags)), flags);
  if (!(await ensureScout(config, io, deps))) return 1;
  if (!(await preflightPasses(config, io, deps))) return 1;
  const run = await resolveRun(config.stateDir, flags.fresh);
  const controller = new AbortController();
  const removeHandlers = installStopHandlers(controller, io);
  try {
    return await executeCrew(config, run, controller.signal, io, deps);
  } catch (error) {
    if (!(error instanceof CrewBusyError)) throw error;
    io.err(error.message);
    return 1;
  } finally {
    removeHandlers();
  }
};

function maxPullsFlag(flags: Flags): number | undefined {
  const maxPulls = positiveNumber(flags.maxPrs, "--max-prs");
  if (maxPulls !== undefined && !Number.isInteger(maxPulls)) throw new UsageError("--max-prs must be an integer");
  return maxPulls;
}

function pullLine(record: PullRecord): string {
  return `mutant ${record.mutantId}: ${record.state} ${record.url ?? "no pull request"} - ${record.detail}`;
}

function publishLines(summary: PublishSummary): string[] {
  return [
    `stop reason: ${summary.stopReason}`,
    `merged: ${summary.merged}`,
    `blocked: ${summary.blocked}`,
    `errored: ${summary.errored}`,
    `skipped: ${summary.skipped}`,
    ...summary.records.map(pullLine),
  ];
}

function publishExit(summary: PublishSummary): number {
  if (summary.stopReason === "aborted") return SIGNAL_EXIT;
  return summary.errored > 0 ? 1 : 0;
}

const runPublishCommand: Handler = async (flags, io, deps) => {
  const maxPulls = maxPullsFlag(flags);
  const config = loadConfig(configPath(flags));
  if (config.publish === null) throw new Error("add a publish section to the config");
  const run = readRunRecord(join(config.stateDir, RUN_FILE));
  if (run === undefined) throw new Error("no run yet; run temper run first");
  const controller = new AbortController();
  const removeHandlers = installStopHandlers(controller, io);
  try {
    const summary = await deps.runPublish({
      config,
      log: new RunLog(join(config.runsDir, `${run.runId}.log`)),
      ledger: new Ledger(join(config.stateDir, LEDGER_FILE)),
      runId: run.runId,
      signal: controller.signal,
      maxPulls,
      retryBlocked: flags.retryBlocked,
    });
    for (const line of publishLines(summary)) io.out(line);
    return publishExit(summary);
  } finally {
    removeHandlers();
  }
};

function lockPid(path: string): number | undefined {
  if (!existsSync(path)) return undefined;
  const pid = Number(readFileSync(path, "utf8").trim());
  return Number.isInteger(pid) && pid > 0 ? pid : undefined;
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function crewActivity(stateDir: string): string {
  const pid = lockPid(join(stateDir, LOCK_FILE));
  if (pid === undefined) return "crew: not running";
  return isAlive(pid) ? `crew: running, pid ${pid}` : `crew: not running (stale lock from pid ${pid})`;
}

function lastCountsLine(stateDir: string): string {
  const summary = readJsonFile(join(stateDir, SUMMARY_FILE)) as Partial<CrewSummary> | undefined;
  const counts = summary?.counts;
  if (counts === undefined) return "last crew: no summary";
  return (
    `last crew: proven ${counts.proven}, gave up ${counts.gaveUp}, ` +
    `errored ${counts.errored}, remaining ${counts.remaining}`
  );
}

function survivorLine(stateDir: string): string {
  const scout = readJsonFile(join(stateDir, SCOUT_FILE)) as { mutants?: Mutant[] } | undefined;
  return scout?.mutants === undefined ? "survivors: no scout.json" : `survivors: ${scout.mutants.length}`;
}

function logTail(config: TemperConfig, run: RunRecord | undefined): string[] {
  if (run === undefined) return [];
  return readLog(join(config.runsDir, `${run.runId}.log`)).slice(-STATUS_LOG_LINES);
}

const runStatus: Handler = async (flags, io) => {
  const config = loadConfig(configPath(flags));
  const run = readRunRecord(join(config.stateDir, RUN_FILE));
  const lines = [
    run === undefined ? "run: no run yet" : `run: ${run.runId} started ${run.startedAt}`,
    crewActivity(config.stateDir),
    lastCountsLine(config.stateDir),
    survivorLine(config.stateDir),
    ...ledgerLines(new Ledger(join(config.stateDir, LEDGER_FILE))),
    ...logTail(config, run),
  ];
  for (const line of lines) io.out(line);
  return 0;
};

const COMMANDS = new Map<string, Handler>([
  ["preflight", runPreflight],
  ["install-tooling", runInstall],
  ["scout", runScoutCommand],
  ["rescore", runRescore],
  ["report", runReport],
  ["judge", runJudge],
  ["recover", runRecover],
  ["verify", runVerify],
  ["run", runCrewCommand],
  ["publish", runPublishCommand],
  ["status", runStatus],
]);

export async function main(argv: string[], io: Io, deps: Partial<Deps> = {}): Promise<number> {
  const [command, ...rest] = argv;
  if (command === undefined || command === "help" || command === "--help") {
    io.out(USAGE);
    return 0;
  }
  const handler = COMMANDS.get(command);
  if (handler === undefined) {
    io.err(`unknown command: ${command}`);
    io.err(USAGE);
    return USAGE_EXIT;
  }
  try {
    return await handler(parseFlags(rest), io, { ...DEFAULT_DEPS, ...deps });
  } catch (error) {
    if (error instanceof UsageError) {
      io.err(error.message);
      return USAGE_EXIT;
    }
    io.err(`error: ${messageOf(error)}`);
    return 1;
  }
}

function isDirectRun(): boolean {
  const script = process.argv[1];
  return (
    script !== undefined &&
    existsSync(script) &&
    realpathSync(script) === realpathSync(fileURLToPath(import.meta.url))
  );
}

if (isDirectRun()) {
  main(process.argv.slice(2), { out: console.log, err: console.error })
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      console.error(`error: ${messageOf(error)}`);
      process.exitCode = 1;
    });
}
