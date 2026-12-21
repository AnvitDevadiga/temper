import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { join } from "node:path";
import type { TemperConfig } from "./config.js";
import { runCommand, type ExecResult } from "./exec.js";
import { parseReport, rankSurvivors, scoreOf } from "./mutants.js";
import type { Mutant, MutationScore } from "./types.js";

export type CheckStatus = "ok" | "warn" | "fail";

export interface Check {
  name: string;
  status: CheckStatus;
  detail: string;
}

export interface PreflightReport {
  ok: boolean;
  checks: Check[];
}

export const STRYKER_VERSION = "10.1.1";

export interface ScoutResult {
  score: MutationScore;
  ranked: Mutant[];
  reportPath: string;
  scoutPath: string;
}

const GIT_TIMEOUT_MS = 30_000;
const INSTALL_TIMEOUT_MS = 10 * 60_000;
const SCOUT_TIMEOUT_MS = 2 * 60 * 60_000;
const STRYKER_TIMEOUT_MS = 15_000;
const STRYKER_TEMP_DIR = ".stryker-tmp";
const TAIL_LINES = 20;
const MIN_NODE_MAJOR = 22;
const MOCHA_CONFLICT_MAJOR = 12;
const JEST_CONFIG_NAMES = ["jest.config.js", "jest.config.cjs", "jest.config.mjs", "jest.config.ts", "jest.config.json"];

function check(name: string, status: CheckStatus, detail: string): Check {
  return { name, status, detail };
}

function majorOf(version: string): number {
  return Number(version.split(".")[0]);
}

function git(repoDir: string, args: string[]): Promise<ExecResult> {
  return runCommand({ command: "git", args, cwd: repoDir, timeoutMs: GIT_TIMEOUT_MS });
}

async function installedVersion(repoDir: string, name: string): Promise<string | null> {
  try {
    const manifest = JSON.parse(await readFile(join(repoDir, "node_modules", name, "package.json"), "utf8")) as {
      version?: unknown;
    };
    return typeof manifest.version === "string" ? manifest.version : null;
  } catch {
    return null;
  }
}

async function repoCheck(repoDir: string): Promise<Check> {
  if (!existsSync(repoDir)) return check("repo", "fail", `${repoDir} does not exist`);
  const result = await git(repoDir, ["rev-parse", "--is-inside-work-tree"]);
  if (result.exitCode === 0 && result.stdout.trim() === "true") {
    return check("repo", "ok", `git work tree at ${repoDir}`);
  }
  return check("repo", "fail", `${repoDir} is not a git work tree`);
}

async function cleanTreeCheck(repoDir: string): Promise<Check> {
  const result = await git(repoDir, ["status", "--porcelain"]);
  if (result.exitCode !== 0) return check("clean tree", "warn", "git status failed");
  const dirty = result.stdout.split("\n").filter((line) => line.trim() !== "").length;
  if (dirty === 0) return check("clean tree", "ok", "no uncommitted changes");
  return check("clean tree", "warn", `${dirty} path(s) have uncommitted changes`);
}

async function packageJsonCheck(repoDir: string): Promise<Check> {
  const path = join(repoDir, "package.json");
  try {
    await readFile(path);
    return check("package.json", "ok", "package.json is readable");
  } catch {
    return check("package.json", "fail", `cannot read ${path}`);
  }
}

async function runnerCheck(repoDir: string): Promise<Check> {
  const version = await installedVersion(repoDir, "jest");
  if (version === null) return check("test runner", "fail", "jest is not installed");
  return check("test runner", "ok", `jest ${version}`);
}

async function strykerCheck(repoDir: string): Promise<Check> {
  const version = await installedVersion(repoDir, "@stryker-mutator/core");
  if (version === null) return check("stryker", "warn", "not installed; run: temper install-tooling");
  if (version !== STRYKER_VERSION) {
    return check("stryker", "warn", `@stryker-mutator/core ${version} differs from ${STRYKER_VERSION}`);
  }
  return check("stryker", "ok", `@stryker-mutator/core ${version}`);
}

async function toolingCheck(repoDir: string): Promise<Check> {
  const mocha = await installedVersion(repoDir, "mocha");
  const mochaRunner = await installedVersion(repoDir, "@stryker-mutator/mocha-runner");
  if (mocha !== null && majorOf(mocha) >= MOCHA_CONFLICT_MAJOR && mochaRunner !== null) {
    return check("tooling mismatch", "fail", "Stryker 10's Mocha plugin cannot load Mocha 12");
  }
  return check("tooling mismatch", "ok", "no Mocha conflict");
}

function nodeCheck(): Check {
  const version = process.versions.node;
  if (majorOf(version) >= MIN_NODE_MAJOR) return check("node", "ok", `Node ${version}`);
  return check("node", "fail", `Node ${version} is older than ${MIN_NODE_MAJOR}`);
}

export async function preflight(config: TemperConfig): Promise<PreflightReport> {
  const checks = [
    await repoCheck(config.repoDir),
    await cleanTreeCheck(config.repoDir),
    await packageJsonCheck(config.repoDir),
    await runnerCheck(config.repoDir),
    await strykerCheck(config.repoDir),
    await toolingCheck(config.repoDir),
    nodeCheck(),
  ];
  return { ok: checks.every((c) => c.status !== "fail"), checks };
}

function tsconfigOptions(tsconfig: string | null): Record<string, unknown> {
  return tsconfig === null ? {} : { checkers: ["typescript"], tsconfigFile: tsconfig };
}

function jestConfigOptions(repoDir: string): Record<string, unknown> {
  const configFile = JEST_CONFIG_NAMES.find((name) => existsSync(join(repoDir, name)));
  return configFile === undefined ? {} : { jest: { configFile } };
}

export function strykerConfigFor(config: TemperConfig, reportPath: string): Record<string, unknown> {
  return {
    testRunner: "jest",
    ...tsconfigOptions(config.tsconfig),
    mutate: config.mutate,
    coverageAnalysis: "perTest",
    reporters: ["json"],
    jsonReporter: { fileName: reportPath },
    concurrency: config.concurrency ?? Math.max(1, cpus().length - 2),
    timeoutMS: STRYKER_TIMEOUT_MS,
    ...jestConfigOptions(config.repoDir),
  };
}

function strykerPackages(tsconfig: string | null): string[] {
  const names = ["@stryker-mutator/core", "@stryker-mutator/jest-runner"];
  if (tsconfig !== null) names.push("@stryker-mutator/typescript-checker");
  return names.map((name) => `${name}@${STRYKER_VERSION}`);
}

export async function installTooling(config: TemperConfig): Promise<ExecResult> {
  return runCommand({
    command: "npm",
    args: ["install", "--no-save", "--ignore-scripts", "--no-audit", "--no-fund", ...strykerPackages(config.tsconfig)],
    cwd: config.repoDir,
    env: config.env,
    timeoutMs: INSTALL_TIMEOUT_MS,
  });
}

function failureReason(exec: ExecResult): string {
  if (exec.timedOut) return "timed out";
  if (exec.spawnError !== undefined) return `could not start: ${exec.spawnError}`;
  return `exited with code ${exec.exitCode ?? exec.signal}`;
}

function lastLines(exec: ExecResult): string {
  return [exec.stdout, exec.stderr].join("\n").trimEnd().split("\n").slice(-TAIL_LINES).join("\n");
}

async function runStryker(config: TemperConfig, configPath: string, timeoutMs: number): Promise<void> {
  const exec = await runCommand({
    command: "npx",
    args: ["stryker", "run", configPath],
    cwd: config.repoDir,
    env: config.env,
    timeoutMs,
  });
  if (exec.timedOut || exec.exitCode !== 0) {
    throw new Error(`stryker run ${failureReason(exec)}:\n${lastLines(exec)}`);
  }
}

async function readReport(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`cannot read Stryker report ${path}: ${(error as Error).message}`);
  }
}

export async function runScout(config: TemperConfig, options: { timeoutMs?: number } = {}): Promise<ScoutResult> {
  await mkdir(config.stateDir, { recursive: true });
  const reportPath = join(config.stateDir, "stryker-report.json");
  const configPath = join(config.stateDir, "stryker.config.json");
  const scoutPath = join(config.stateDir, "scout.json");
  await writeFile(configPath, JSON.stringify(strykerConfigFor(config, reportPath), null, 2));
  try {
    await runStryker(config, configPath, options.timeoutMs ?? SCOUT_TIMEOUT_MS);
  } finally {
    await rm(join(config.repoDir, STRYKER_TEMP_DIR), { recursive: true, force: true });
  }
  const mutants = parseReport(await readReport(reportPath));
  const score = scoreOf(mutants);
  const ranked = rankSurvivors(mutants);
  await writeFile(scoutPath, JSON.stringify({ generatedAt: new Date().toISOString(), score, mutants: ranked }, null, 2));
  return { score, ranked, reportPath, scoutPath };
}
