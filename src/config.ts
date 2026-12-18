import { existsSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";

export interface TemperConfig {
  repoDir: string;
  stateDir: string;
  runner: "jest";
  env: Record<string, string>;
  mutate: string[];
  allowedTestDir: string;
  tsconfig: string | null;
  testTimeoutMs: number;
}

const DEFAULT_STATE_DIR = ".temper-state";
const DEFAULT_TIMEOUT_MS = 60_000;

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

function parseTsconfig(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  return requireString(value, "target.tsconfig");
}

export function loadConfig(filePath: string): TemperConfig {
  const raw = requireDict(readJson(filePath), "config");
  const target = requireDict(raw["target"], "target");
  const baseDir = dirname(resolve(filePath));
  const stateDir = raw["stateDir"] === undefined ? DEFAULT_STATE_DIR : requireString(raw["stateDir"], "stateDir");
  return {
    repoDir: resolve(baseDir, requireString(target["repoDir"], "target.repoDir")),
    stateDir: resolve(baseDir, stateDir),
    runner: parseRunner(target["runner"]),
    env: parseEnv(target["env"]),
    mutate: parseMutate(target["mutate"]),
    allowedTestDir: parseAllowedTestDir(target["allowedTestDir"]),
    tsconfig: parseTsconfig(target["tsconfig"]),
    testTimeoutMs: parseTimeout(target["testTimeoutMs"]),
  };
}
