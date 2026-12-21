import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import type { RepoCheck } from "./types.js";

export interface TemperConfig {
  repoDir: string;
  stateDir: string;
  runsDir: string;
  runner: "jest";
  env: Record<string, string>;
  mutate: string[];
  allowedTestDir: string;
  tsconfig: string | null;
  testTimeoutMs: number;
  /** How many test workers Stryker may use. Null means every core but two. */
  concurrency: number | null;
  checks: RepoCheck[];
  /** The repository's formatter, run on each test before it is judged. */
  format: RepoCheck | null;
  crew: CrewConfig;
  publish: PublishConfig | null;
}

export interface PublishConfig {
  repo: string;
  baseBranch: string;
  requiredCheck: string;
  checkTimeoutMin: number;
  pollSeconds: number;
  /** When false, a pull request that passes its checks is left open for a person to merge. */
  merge: boolean;
  maxPulls: number;
  /** Branches are named `<branchPrefix>/m<id>`. A separate prefix keeps one pass apart from an earlier one. */
  branchPrefix: string;
}

export interface CrewWriterConfig {
  command: string;
  commandArgs: string[];
  provider: string;
  model: string;
  timeoutSec: number;
  passEnv: string[];
}

export interface CrewConfig {
  maxMutants: number;
  maxHours: number | null;
  maxAttempts: number;
  pauseMs: number;
  writer: CrewWriterConfig;
}

const DEFAULT_STATE_DIR = ".temper-state";
const DEFAULT_RUNS_DIR = "runs";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_CREW_MAX_MUTANTS = 200;
const DEFAULT_CREW_MAX_ATTEMPTS = 2;
const CREW_MAX_ATTEMPTS_LIMIT = 5;
const DEFAULT_WRITER_COMMAND = "tirion";
const DEFAULT_WRITER_PROVIDER = "claude_code";
const DEFAULT_WRITER_MODEL = "claude-haiku-5-5";
const DEFAULT_WRITER_TIMEOUT_SEC = 600;
const DEFAULT_PUBLISH_BASE_BRANCH = "main";
const DEFAULT_PUBLISH_CHECK = "SonarQube";
const DEFAULT_PUBLISH_CHECK_TIMEOUT_MIN = 45;
const DEFAULT_PUBLISH_POLL_SECONDS = 30;
const DEFAULT_PUBLISH_MAX_PULLS = 100;
const PUBLISH_REPO = /^[\w.-]+\/[\w.-]+$/;
const DEFAULT_PUBLISH_BRANCH_PREFIX = "temper";
const BRANCH_PREFIX = /^[A-Za-z0-9][\w.-]*$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

type Dict = Record<string, unknown>;

function isDict(value: unknown): value is Dict {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireDict(value: unknown, what: string): Dict {
  if (!isDict(value)) throw new Error(`${what} must be an object`);
  return value;
}

function requireString(value: unknown, what: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${what} must be a non-empty string`);
  return value;
}

function readJson(filePath: string): unknown {
  if (!existsSync(filePath)) throw new Error(`config file not found: ${filePath}`);
  const text = readFileSync(filePath, "utf8");
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`config file ${filePath} is not valid JSON: ${(error as Error).message}`);
  }
}

function parseRunner(value: unknown): "jest" {
  if (value !== "jest") throw new Error('target.runner must be "jest"');
  return "jest";
}

function parseMutate(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || !value.every((glob) => typeof glob === "string")) {
    throw new Error("target.mutate must be a non-empty array of strings");
  }
  return value;
}

function parseAllowedTestDir(value: unknown): string {
  const dir = requireString(value, "target.allowedTestDir");
  if (isAbsolute(dir) || dir.split(/[\\/]/).includes("..")) {
    throw new Error('target.allowedTestDir must be relative and must not contain ".."');
  }
  return dir;
}

function parseEnv(value: unknown): Record<string, string> {
  if (value === undefined) return {};
  const env: Record<string, string> = {};
  for (const [key, entry] of Object.entries(requireDict(value, "target.env"))) {
    if (typeof entry !== "string") throw new Error(`target.env.${key} must be a string`);
    env[key] = entry;
  }
  return env;
}

function parseTimeout(value: unknown): number {
  if (value === undefined) return DEFAULT_TIMEOUT_MS;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new Error("target.testTimeoutMs must be a positive integer");
  }
  return value;
}

function parseCheck(value: unknown, label: string): RepoCheck {
  const entry = requireDict(value, label);
  const args = entry["args"];
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === "string")) {
    throw new Error(`${label}.args must be an array of strings`);
  }
  const timeout = entry["timeoutMs"];
  if (timeout !== undefined && (typeof timeout !== "number" || !Number.isInteger(timeout) || timeout < 1)) {
    throw new Error(`${label}.timeoutMs must be a positive integer`);
  }
  return {
    name: requireString(entry["name"], `${label}.name`),
    command: requireString(entry["command"], `${label}.command`),
    args,
    timeoutMs: timeout ?? null,
  };
}

function parseChecks(value: unknown): RepoCheck[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("target.checks must be an array");
  return value.map((entry, index) => parseCheck(entry, `target.checks[${index}]`));
}

function parseFormat(value: unknown): RepoCheck | null {
  if (value === undefined || value === null) return null;
  return parseCheck(value, "target.format");
}

function parseTsconfig(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return requireString(value, "target.tsconfig");
}

function withDefault<T>(value: unknown, fallback: T, parse: (value: unknown) => T): T {
  return value === undefined ? fallback : parse(value);
}

function parsePositiveInteger(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new Error(`${what} must be a positive integer`);
  }
  return value;
}

function parseConcurrency(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  return parsePositiveInteger(value, "target.concurrency");
}

function parseMaxHours(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new Error("crew.maxHours must be a positive number or null");
  }
  return value;
}

function parseMaxAttempts(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > CREW_MAX_ATTEMPTS_LIMIT) {
    throw new Error(`crew.maxAttempts must be an integer from 1 to ${CREW_MAX_ATTEMPTS_LIMIT}`);
  }
  return value;
}

function parsePauseMs(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error("crew.pauseMs must be an integer of at least 0");
  }
  return value;
}

function parseStringList(value: unknown, what: string, rule: (item: string) => boolean, expected: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string" && rule(item))) {
    throw new Error(`${what} must be ${expected}`);
  }
  return value;
}

function parseWriter(value: unknown): CrewWriterConfig {
  const writer: Dict = value === undefined ? {} : requireDict(value, "crew.writer");
  return {
    command: withDefault(writer["command"], DEFAULT_WRITER_COMMAND, (v) => requireString(v, "crew.writer.command")),
    commandArgs: parseStringList(writer["commandArgs"], "crew.writer.commandArgs", () => true, "an array of strings"),
    provider: withDefault(writer["provider"], DEFAULT_WRITER_PROVIDER, (v) => requireString(v, "crew.writer.provider")),
    model: withDefault(writer["model"], DEFAULT_WRITER_MODEL, (v) => requireString(v, "crew.writer.model")),
    timeoutSec: withDefault(writer["timeoutSec"], DEFAULT_WRITER_TIMEOUT_SEC, (v) =>
      parsePositiveInteger(v, "crew.writer.timeoutSec"),
    ),
    passEnv: parseStringList(
      writer["passEnv"],
      "crew.writer.passEnv",
      (item) => ENV_NAME.test(item),
      "an array of environment variable names",
    ),
  };
}

function parseCrew(value: unknown): CrewConfig {
  const crew: Dict = value === undefined ? {} : requireDict(value, "crew");
  return {
    maxMutants: withDefault(crew["maxMutants"], DEFAULT_CREW_MAX_MUTANTS, (v) =>
      parsePositiveInteger(v, "crew.maxMutants"),
    ),
    maxHours: parseMaxHours(crew["maxHours"]),
    maxAttempts: withDefault(crew["maxAttempts"], DEFAULT_CREW_MAX_ATTEMPTS, parseMaxAttempts),
    pauseMs: withDefault(crew["pauseMs"], 0, parsePauseMs),
    writer: parseWriter(crew["writer"]),
  };
}

function parseBoolean(value: unknown, what: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${what} must be true or false`);
  return value;
}

function parsePublishRepo(value: unknown): string {
  if (typeof value !== "string" || !PUBLISH_REPO.test(value)) throw new Error("publish.repo must be owner/name");
  return value;
}

function parseBranchPrefix(value: unknown): string {
  const prefix = requireString(value, "publish.branchPrefix");
  if (!BRANCH_PREFIX.test(prefix) || prefix.includes("..") || prefix.endsWith(".") || prefix.endsWith(".lock")) {
    throw new Error("publish.branchPrefix must be one safe branch name part such as temper or temper-pass2");
  }
  return prefix;
}

function parsePublish(value: unknown): PublishConfig | null {
  if (value === undefined) return null;
  const publish = requireDict(value, "publish");
  return {
    repo: parsePublishRepo(publish["repo"]),
    baseBranch: withDefault(publish["baseBranch"], DEFAULT_PUBLISH_BASE_BRANCH, (v) =>
      requireString(v, "publish.baseBranch"),
    ),
    requiredCheck: withDefault(publish["requiredCheck"], DEFAULT_PUBLISH_CHECK, (v) =>
      requireString(v, "publish.requiredCheck"),
    ),
    checkTimeoutMin: withDefault(publish["checkTimeoutMin"], DEFAULT_PUBLISH_CHECK_TIMEOUT_MIN, (v) =>
      parsePositiveInteger(v, "publish.checkTimeoutMin"),
    ),
    pollSeconds: withDefault(publish["pollSeconds"], DEFAULT_PUBLISH_POLL_SECONDS, (v) =>
      parsePositiveInteger(v, "publish.pollSeconds"),
    ),
    merge: withDefault(publish["merge"], false, (v) => parseBoolean(v, "publish.merge")),
    maxPulls: withDefault(publish["maxPulls"], DEFAULT_PUBLISH_MAX_PULLS, (v) =>
      parsePositiveInteger(v, "publish.maxPulls"),
    ),
    branchPrefix: withDefault(publish["branchPrefix"], DEFAULT_PUBLISH_BRANCH_PREFIX, parseBranchPrefix),
  };
}

export function loadConfig(filePath: string): TemperConfig {
  const raw = requireDict(readJson(filePath), "config");
  const target = requireDict(raw["target"], "target");
  const baseDir = dirname(resolve(filePath));
  const stateDir = raw["stateDir"] === undefined ? DEFAULT_STATE_DIR : requireString(raw["stateDir"], "stateDir");
  return {
    repoDir: resolve(baseDir, requireString(target["repoDir"], "target.repoDir")),
    stateDir: resolve(baseDir, stateDir),
    runsDir: resolve(baseDir, withDefault(raw["runsDir"], DEFAULT_RUNS_DIR, (value) => requireString(value, "runsDir"))),
    runner: parseRunner(target["runner"]),
    env: parseEnv(target["env"]),
    mutate: parseMutate(target["mutate"]),
    allowedTestDir: parseAllowedTestDir(target["allowedTestDir"]),
    tsconfig: parseTsconfig(target["tsconfig"]),
    testTimeoutMs: parseTimeout(target["testTimeoutMs"]),
    concurrency: parseConcurrency(target["concurrency"]),
    checks: parseChecks(target["checks"]),
    format: parseFormat(target["format"]),
    crew: parseCrew(raw["crew"]),
    publish: parsePublish(raw["publish"]),
  };
}
