import { accessSync, constants, existsSync, statSync } from "node:fs";
import { mkdir, readFile } from "node:fs/promises";
import { delimiter, join, resolve } from "node:path";
import {
  FileSubagentSessionStore,
  LocalSandbox,
  SubagentSupervisor,
  createShellSubagentProfile,
  type SubagentSessionRecord,
} from "@future-agi/omega-core";
import { runCommand } from "./exec.js";
import { backoffMs, sleep, type Sleep } from "./pacing.js";
import type { Check } from "./scout.js";
import type { Mutant } from "./types.js";

export interface WriterOptions {
  command: string;
  commandArgs?: string[];
  provider: string;
  model: string;
  timeoutSec: number;
  passEnv?: string[];
  stateDir: string;
  maxWaitMs?: number;
  sleep?: Sleep;
}

export interface WriterRequest {
  repoDir: string;
  mutant: Mutant;
  testFile: string;
  attempt: number;
  feedback?: string;
}

export type WriterStatus = "written" | "no_file" | "equivalent" | "failed";

export interface WriterResult {
  status: WriterStatus;
  testFile: string;
  sessionId: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  durationMs: number;
  detail: string;
}

export class WriterUnavailableError extends Error {}

export interface Writer {
  write(request: WriterRequest): Promise<WriterResult>;
}

interface Report {
  completed: boolean;
  exitCode: number | null;
  error: string | null;
  stderr: string;
  sessionId: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  finalText: string;
}

interface RawResult {
  outcome?: { status?: unknown };
  exit_code?: unknown;
  error?: unknown;
  session_id?: unknown;
  final_text?: unknown;
  usage?: { turn?: { input_tokens?: unknown; output_tokens?: unknown } };
}

const DEFAULT_MAX_WAIT_MS = 7_200_000;
const MAX_DENIED_TRIES = 3;
const EQUIVALENT_PREFIX = "EQUIVALENT:";
const MAX_DETAIL_CHARS = 300;
const LIMIT_BASE_WAIT_MS = 60_000;
const LIMIT_MAX_WAIT_MS = 1_800_000;
const UNAVAILABLE_EXIT_CODE = 75;
const TIMEOUT_GRACE_SEC = 60;
const SOURCE_WINDOW = 12;
const RESULT_PREFIX = '{"schema_version"';
const DENIED_PATTERN = /requested permission|denied under fail-on-ask/i;
const UNAVAILABLE_PATTERN =
  /usage limit|rate limit|limit reached|too many requests|429|overloaded|plan is unavailable|connection lost|temporarily unavailable/i;
const WORKER_ENV_NAMES = ["USER", "LOGNAME"];
const CLAUDE_PROVIDER = "claude_code";
const TIRION_PROMPT = "Do the task described on stdin. When finished, reply with one short sentence.";
const VERSION_TIMEOUT_MS = 30_000;
const NO_SOURCE = "(source not available)";
const DENIED_DETAIL = `Tirion asked for a permission that unattended runs refuse, ${MAX_DENIED_TRIES} times in a row.`;

export function createWriter(options: WriterOptions): Writer {
  return { write: (request) => writeWithRetries(options, request) };
}

async function writeWithRetries(options: WriterOptions, request: WriterRequest): Promise<WriterResult> {
  const started = Date.now();
  const prompt = buildPrompt(request, await sourceContext(request.repoDir, request.mutant));
  const wait = options.sleep ?? sleep;
  const maxWaitMs = options.maxWaitMs ?? DEFAULT_MAX_WAIT_MS;
  let waited = 0;
  let limitHits = 0;
  let denials = 0;
  for (;;) {
    const report = await runTirion(options, request, prompt);
    if (isDenied(report) && ++denials < MAX_DENIED_TRIES) continue;
    if (!isUnavailable(report)) return resultOf(request, report, Date.now() - started);
    if (waited >= maxWaitMs) {
      throw new WriterUnavailableError(`Tirion stayed unavailable for ${waited} ms: ${errorText(report)}`);
    }
    const delay = Math.min(backoffMs(++limitHits, LIMIT_BASE_WAIT_MS, LIMIT_MAX_WAIT_MS), maxWaitMs - waited);
    await wait(delay);
    waited += delay;
  }
}

async function runTirion(options: WriterOptions, request: WriterRequest, prompt: string): Promise<Report> {
  await mkdir(options.stateDir, { recursive: true });
  const supervisor = new SubagentSupervisor({
    store: new FileSubagentSessionStore(join(options.stateDir, "subagent-sessions.json")),
  });
  try {
    const profile = createShellSubagentProfile({
      id: "temper-writer",
      name: "Temper test writer",
      command: resolveCommand(options.command),
      args: tirionArgs(options, request),
      env: workerEnv(options),
      timeoutMs: (options.timeoutSec + TIMEOUT_GRACE_SEC) * 1000,
    });
    const sandbox = new LocalSandbox({ mode: "local", root: request.repoDir, inheritEnv: false });
    const session = await supervisor.start({ task: prompt, profile, sandbox });
    return reportOf(await supervisor.wait(session.id));
  } finally {
    supervisor.dispose();
  }
}

export function resolveCommand(command: string, pathEnv: string | undefined = process.env["PATH"]): string {
  if (command.includes("/") || pathEnv === undefined) return command;
  for (const folder of pathEnv.split(delimiter).filter((entry) => entry !== "")) {
    const candidate = resolve(folder, command);
    if (isExecutableFile(candidate)) return candidate;
  }
  return command;
}

function isExecutableFile(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function tirionArgs(options: WriterOptions, request: WriterRequest): string[] {
  return [
    ...(options.commandArgs ?? []),
    "--cd",
    request.repoDir,
    "--prompt",
    TIRION_PROMPT,
    "--access",
    "workspace",
    "--prompt-permission-mode",
    "fail-on-ask",
    "--timeout",
    String(options.timeoutSec),
    "--max-model-requests",
    "30",
    "--format",
    "result-json",
    "--build-base-model",
    options.model,
    "--no-subagents",
    "--no-memory-auto-save",
  ];
}

function workerEnv(options: WriterOptions): Record<string, string> {
  const env: Record<string, string> = { TIRION_BUILD_PROVIDER_PROFILE: options.provider };
  for (const name of [...WORKER_ENV_NAMES, ...(options.passEnv ?? [])]) {
    const value = process.env[name];
    if (value !== undefined) env[name] = value;
  }
  return env;
}

function parseResult(stdout: string): RawResult {
  const line = stdout.split("\n").find((candidate) => candidate.startsWith(RESULT_PREFIX));
  if (line === undefined) return {};
  try {
    return JSON.parse(line) as RawResult;
  } catch {
    return {};
  }
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

function reportOf(session: SubagentSessionRecord): Report {
  const result = session.result;
  const raw = parseResult(result?.stdout ?? "");
  return {
    completed: raw.outcome?.status === "completed",
    exitCode: result?.exitCode ?? null,
    error: stringOrNull(raw.error) ?? (result === undefined ? (session.error ?? session.status) : null),
    stderr: result?.stderr ?? "",
    sessionId: stringOrNull(raw.session_id),
    inputTokens: numberOrNull(raw.usage?.turn?.input_tokens),
    outputTokens: numberOrNull(raw.usage?.turn?.output_tokens),
    finalText: stringOrNull(raw.final_text) ?? "",
  };
}

function isDenied(report: Report): boolean {
  return !report.completed && DENIED_PATTERN.test(`${report.error ?? ""}\n${report.stderr}`);
}

function isUnavailable(report: Report): boolean {
  if (report.completed) return false;
  return report.exitCode === UNAVAILABLE_EXIT_CODE || UNAVAILABLE_PATTERN.test(`${report.error ?? ""}\n${report.stderr}`);
}

function errorText(report: Report): string {
  const first = (report.error ?? report.stderr.trim()).split("\n")[0]?.trim() ?? "";
  return first === "" ? "no error reported" : first;
}

function resultOf(request: WriterRequest, report: Report, durationMs: number): WriterResult {
  const base = {
    testFile: request.testFile,
    sessionId: report.sessionId,
    inputTokens: report.inputTokens,
    outputTokens: report.outputTokens,
    durationMs,
  };
  if (!report.completed) {
    const detail = isDenied(report) ? DENIED_DETAIL : `Tirion failed: ${errorText(report)}.`;
    return { ...base, status: "failed", detail };
  }
  if (existsSync(join(request.repoDir, request.testFile))) {
    return { ...base, status: "written", detail: `Tirion wrote ${request.testFile}.` };
  }
  const claim = equivalentClaim(report.finalText);
  if (claim !== null) return { ...base, status: "equivalent", detail: `Tirion says this mutant is equivalent: ${claim}` };
  return { ...base, status: "no_file", detail: `Tirion finished without writing ${request.testFile}.` };
}

function equivalentClaim(finalText: string): string | null {
  const text = finalText.trim();
  if (!text.startsWith(EQUIVALENT_PREFIX)) return null;
  const reason = text.slice(EQUIVALENT_PREFIX.length).replace(/\s+/g, " ").trim();
  return (reason === "" ? "no reason given" : reason).slice(0, MAX_DETAIL_CHARS);
}

const RULES = [
  "Create or overwrite only the TEST FILE and edit nothing else.",
  "The test must pass on the current code and fail if the mutant replaced the original.",
  "Test behaviour by calling the code, never read source files or this file's own path.",
  "Assert concrete values.",
  "Match the style of the existing tests.",
  "Run only that file with the project's Jest and make sure it passes.",
  "Run only plain shell commands such as npx jest <file>: no command substitution, no eval, and no inline code such as node -e. Use the file tools to read and write files.",
  `If you conclude that no test can tell the mutant from the original because the behaviour cannot differ, write no test file and reply with one sentence that starts with ${EQUIVALENT_PREFIX} followed by the reason.`,
  "Otherwise reply with one short sentence.",
];

export function buildPrompt(request: WriterRequest, sourceContext: string): string {
  const { mutant } = request;
  const lines = [
    "You are writing one test that fails on a planted bug and passes on the real code.",
    "The test file must be a Jest test written in TypeScript.",
    "",
    `TEST FILE: ${request.testFile}`,
    `MUTANT FILE: ${mutant.file}`,
    `MUTANT LINE: ${mutant.start.line}`,
    `MUTATOR: ${mutant.mutator}`,
    `ORIGINAL TEXT: ${mutant.original}`,
    `REPLACEMENT TEXT: ${mutant.replacement}`,
    `ATTEMPT: ${request.attempt}`,
    "",
    "SOURCE CONTEXT:",
    sourceContext,
    "",
    "RULES:",
    ...RULES.map((rule, index) => `${index + 1}. ${rule}`),
  ];
  if (request.feedback !== undefined) {
    lines.push("", `Previous attempt: ${request.feedback}. The old test file is still on disk; rewrite it.`);
  }
  return lines.join("\n");
}

async function sourceContext(repoDir: string, mutant: Mutant): Promise<string> {
  let lines: string[];
  try {
    lines = (await readFile(resolve(repoDir, mutant.file), "utf8")).split("\n");
  } catch {
    return NO_SOURCE;
  }
  const from = Math.max(1, mutant.start.line - SOURCE_WINDOW);
  const to = Math.min(lines.length, mutant.start.line + SOURCE_WINDOW);
  return lines
    .slice(from - 1, to)
    .map((line, index) => `${from + index}: ${line}`)
    .join("\n");
}

function check(name: string, status: Check["status"], detail: string): Check {
  return { name, status, detail };
}

function missingEnv(names: string[]): string[] {
  return names.filter((name) => process.env[name] === undefined);
}

async function tirionCheck(options: WriterOptions): Promise<Check> {
  const exec = await runCommand({
    command: options.command,
    args: [...(options.commandArgs ?? []), "--version"],
    cwd: process.cwd(),
    timeoutMs: VERSION_TIMEOUT_MS,
  });
  if (exec.exitCode === 0) return check("tirion", "ok", `${options.command} --version exits 0`);
  const reason = exec.spawnError ?? `exited with ${exec.exitCode ?? exec.signal}`;
  return check("tirion", "fail", `${options.command} --version failed: ${reason}`);
}

function claudeEnvCheck(): Check {
  const missing = missingEnv(WORKER_ENV_NAMES);
  if (missing.length === 0) return check("claude login env", "ok", "USER and LOGNAME are set");
  return check(
    "claude login env",
    "fail",
    `${missing.join(" and ")} not set: Omega hides them from the worker, and Tirion's Claude sign-in needs them`,
  );
}

function providerCheck(passEnv: string[]): Check {
  const missing = missingEnv(passEnv);
  if (missing.length === 0) return check("provider", "ok", "every passEnv name is set");
  return check("provider", "warn", `${missing.join(", ")} not set in the environment`);
}

export async function writerPreflight(options: WriterOptions): Promise<Check[]> {
  const provider =
    options.provider === CLAUDE_PROVIDER ? claudeEnvCheck() : providerCheck(options.passEnv ?? []);
  return [await tirionCheck(options), provider];
}
