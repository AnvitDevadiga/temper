#!/usr/bin/env node
// Pull-the-plug test: start a real crew run, kill it hard while it works, start it
// again, and check from the run log and the ledger that no finished work was redone.
// Usage: node scripts/pull-the-plug.mjs --config <file> [--after <n>] [--max-mutants <n>] [--delay <ms>]
import { spawn, execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "dist", "cli.js");
const POLL_MS = 500;
const PHASE_TIMEOUT_MS = 30 * 60_000;

function parseArgs(argv) {
  const args = { after: 2, maxMutants: 4, delay: 4000, config: undefined };
  const keys = { "--config": "config", "--after": "after", "--max-mutants": "maxMutants", "--delay": "delay" };
  for (let i = 0; i < argv.length; i += 2) {
    const key = keys[argv[i]];
    if (key === undefined || argv[i + 1] === undefined) throw new Error(`bad argument: ${argv[i]}`);
    args[key] = key === "config" ? resolve(argv[i + 1]) : Number(argv[i + 1]);
  }
  if (args.config === undefined) throw new Error("--config <file> is required");
  for (const key of ["after", "maxMutants", "delay"]) {
    if (!Number.isInteger(args[key]) || args[key] < 1) throw new Error(`--${key} must be a positive integer`);
  }
  return args;
}

function readPaths(configPath) {
  const raw = JSON.parse(readFileSync(configPath, "utf8"));
  const base = dirname(configPath);
  return {
    repoDir: resolve(base, raw.target.repoDir),
    stateDir: resolve(base, raw.stateDir ?? ".temper-state"),
    runsDir: resolve(base, raw.runsDir ?? "runs"),
    allowedTestDir: raw.target.allowedTestDir,
  };
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function startRun(label, args, extra) {
  const argv = [CLI, "run", "--config", args.config, "--max-mutants", String(args.maxMutants), ...extra];
  const child = spawn(process.execPath, argv, { detached: true, stdio: ["ignore", "pipe", "pipe"] });
  const echo = (chunk) => {
    for (const line of String(chunk).split("\n")) if (line.trim() !== "") console.log(`[${label}] ${line}`);
  };
  child.stdout.on("data", echo);
  child.stderr.on("data", echo);
  const exited = new Promise((done) => child.once("exit", (code, signal) => done({ code, signal })));
  return { child, exited };
}

function runLogPath(paths) {
  const file = join(paths.stateDir, "run.json");
  if (!existsSync(file)) return null;
  return join(paths.runsDir, `${JSON.parse(readFileSync(file, "utf8")).runId}.log`);
}

function logLines(path) {
  if (path === null || !existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .flatMap((line) => {
      const match = /^(\S+)\s+(\S+)\s+(.*)$/.exec(line);
      return match === null ? [] : [{ role: match[2], message: match[3] }];
    });
}

async function waitFor(label, check) {
  const started = Date.now();
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() - started > PHASE_TIMEOUT_MS) throw new Error(`timed out waiting for ${label}`);
    await sleep(POLL_MS);
  }
}

const countOf = (lines, role, prefix) =>
  lines.filter((line) => line.role === role && line.message.startsWith(prefix)).length;

async function waitForWork(paths, after) {
  const seen = await waitFor(`${after} referee verdicts`, () => {
    const lines = logLines(runLogPath(paths));
    return countOf(lines, "referee", "[") >= after ? countOf(lines, "crew", "attempt ") : 0;
  });
  await waitFor("the next attempt to start", () => countOf(logLines(runLogPath(paths)), "crew", "attempt ") > seen);
}

function leftoverTirion(paths) {
  const listing = execFileSync("ps", ["-Ao", "pid,command"], { encoding: "utf8" });
  return listing
    .split("\n")
    .filter((line) => line.includes("tirion") && line.includes(paths.repoDir))
    .map((line) => Number(line.trim().split(/\s+/)[0]));
}

function pullThePlug(run, paths) {
  console.log("\nPULLING THE PLUG: kill -9 on the crew and everything it started\n");
  process.kill(-run.child.pid, "SIGKILL");
  for (const pid of leftoverTirion(paths)) {
    console.log(`killing leftover Tirion process ${pid}`);
    process.kill(pid, "SIGKILL");
  }
}

function epochCounts(lines, role) {
  const counts = new Map();
  for (const line of lines) {
    const epoch = line.role === role ? /^\[([^\]]+)\]/.exec(line.message)?.[1] : undefined;
    if (epoch !== undefined) counts.set(epoch, (counts.get(epoch) ?? 0) + 1);
  }
  return counts;
}

function repeatedEpochs(lines) {
  return ["writer", "referee"].flatMap((role) =>
    [...epochCounts(lines, role)].filter(([, count]) => count > 1).map(([epoch]) => `${role} ${epoch}`),
  );
}

async function ledgerOk(paths) {
  const { Ledger } = await import(pathToFileURL(join(ROOT, "dist", "ledger.js")).href);
  const result = new Ledger(join(paths.stateDir, "receipts.jsonl")).verify();
  return { ok: result.ok, count: result.count };
}

function strayChanges(paths) {
  const status = execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], {
    cwd: paths.repoDir,
    encoding: "utf8",
  });
  const allowed = paths.allowedTestDir.replace(/\/+$/, "");
  return status
    .split("\n")
    .filter((line) => line.trim() !== "")
    .filter((line) => !line.slice(3).startsWith(`${allowed}/`));
}

async function evaluate(second, paths) {
  const lines = logLines(runLogPath(paths));
  const repeated = repeatedEpochs(lines);
  const ledger = await ledgerOk(paths);
  const stray = strayChanges(paths);
  const takenOver = lines.filter((line) => line.message.startsWith("taking over"));
  return [
    [second.code === 0, `second run finished normally (exit ${second.code})`],
    [lines.some((line) => line.role === "crew" && line.message.startsWith("resumed run")), "second run says it resumed the first"],
    [repeated.length <= 1, `finished work was not repeated (epochs with two entries: ${repeated.join(", ") || "none"})`],
    [ledger.ok, `ledger hash chain verifies (${ledger.count} receipts)`],
    [stray.length === 0, `no changes left outside ${paths.allowedTestDir} ${stray.join(" | ")}`],
    [true, `interrupted steps taken over: ${takenOver.length === 0 ? "none were in flight" : takenOver.map((l) => l.message).join("; ")}`],
  ];
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const paths = readPaths(args.config);
  const first = startRun("run 1", args, ["--new"]);
  await waitForWork(paths, args.after);
  await sleep(args.delay);
  pullThePlug(first, paths);
  console.log(`first run ended by: ${JSON.stringify(await first.exited)}\n`);
  const second = await startRun("run 2", args, []).exited;
  const results = await evaluate(second, paths);
  for (const [ok, text] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${text}`);
  const passed = results.every(([ok]) => ok);
  console.log(`\nPULL-THE-PLUG TEST: ${passed ? "PASS" : "FAIL"}`);
  process.exitCode = passed ? 0 : 1;
}

main().catch((error) => {
  console.error(`error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
