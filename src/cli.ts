#!/usr/bin/env node
import { existsSync, realpathSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { loadConfig } from "./config.js";
import type { ExecResult } from "./exec.js";
import { Ledger } from "./ledger.js";
import { judge, recover } from "./referee.js";
import { createJestRunner } from "./runner-jest.js";
import { type Check, installTooling, preflight, runScout } from "./scout.js";
import type { Mutant } from "./types.js";

export interface Io {
  out(text: string): void;
  err(text: string): void;
}

export interface Deps {
  preflight: typeof preflight;
  installTooling: typeof installTooling;
  runScout: typeof runScout;
  judge: typeof judge;
  recover: typeof recover;
  createJestRunner: typeof createJestRunner;
}

interface Flags {
  config: string | undefined;
  mutant: string | undefined;
  test: string | undefined;
  ledger: string | undefined;
  runId: string | undefined;
}

type Handler = (flags: Flags, io: Io, deps: Deps) => Promise<number>;

const DEFAULT_CONFIG = "temper.config.json";
const LEDGER_FILE = "receipts.jsonl";
const SCOUT_FILE = "scout.json";
const DEFAULT_RUN_ID = "manual";
const LIST_LIMIT = 10;
const USAGE_EXIT = 64;
const NOT_PROVEN_EXIT = 2;

const USAGE = [
  "usage: temper <command> [options]",
  "",
  "commands:",
  "  preflight          check the target repo, test runner and Stryker",
  "  install-tooling    install Stryker into the target repo",
  "  scout              run Stryker and rank surviving mutants",
  "  judge              judge one test against one mutant",
  "  recover            restore a source file left mutated by an interrupted run",
  "  verify             check the receipt ledger's hash chain",
  "  help               show this message",
  "",
  "options:",
  "  --config <path>    config file (default: temper.config.json)",
  "  --mutant <id>      mutant to judge (judge)",
  "  --test <path>      test file relative to the repo (judge)",
  "  --ledger <path>    receipt ledger (judge, verify)",
  "  --run-id <id>      run id recorded on the receipt (judge)",
].join("\n");

const OPTIONS = {
  config: { type: "string" },
  mutant: { type: "string" },
  test: { type: "string" },
  ledger: { type: "string" },
  "run-id": { type: "string" },
} as const;

const DEFAULT_DEPS: Deps = { preflight, installTooling, runScout, judge, recover, createJestRunner };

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
  const path = join(stateDir, SCOUT_FILE);
  if (!existsSync(path)) throw new Error(`scout.json not found at ${path}; run temper scout first`);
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

const runScoutCommand: Handler = async (flags, io, deps) => {
  const config = loadConfig(configPath(flags));
  const report = await deps.preflight(config);
  if (!report.ok) {
    for (const check of report.checks.filter((candidate) => candidate.status === "fail")) io.out(checkLine(check));
    return 1;
  }
  const result = await deps.runScout(config);
  const { score } = result;
  io.out(`mutation score ${score.score}% (${score.killed + score.timeout} of ${score.valid} caught)`);
  io.out(`surviving mutants: ${result.ranked.length}`);
  for (const mutant of result.ranked.slice(0, LIST_LIMIT)) {
    io.out(`${mutant.id}  ${mutant.mutator}  ${mutant.file}:${mutant.start.line}`);
  }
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
    {
      runner: deps.createJestRunner(),
      stateDir: config.stateDir,
      allowedTestDir: config.allowedTestDir,
      env: config.env,
      timeoutMs: config.testTimeoutMs,
    },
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

const COMMANDS = new Map<string, Handler>([
  ["preflight", runPreflight],
  ["install-tooling", runInstall],
  ["scout", runScoutCommand],
  ["judge", runJudge],
  ["recover", runRecover],
  ["verify", runVerify],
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
