import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { TemperConfig } from "../src/config.js";
import { runCommand, type ExecResult } from "../src/exec.js";
import {
  installTooling,
  preflight,
  runScout,
  STRYKER_VERSION,
  strykerConfigFor,
  type PreflightReport,
} from "../src/scout.js";

const FAKE_TOOL = `
import { readFileSync, writeFileSync } from "node:fs";
const args = process.argv.slice(2);
writeFileSync(process.env.FAKE_ARGV_FILE, JSON.stringify({ args, cwd: process.cwd() }));
const mode = process.env.FAKE_MODE ?? "ok";
if (mode === "sleep") setInterval(() => {}, 1000);
else if (mode === "fail") {
  console.error("boom");
  process.exit(3);
} else if (args[0] === "stryker") {
  const { jsonReporter } = JSON.parse(readFileSync(args[2], "utf8"));
  writeFileSync(jsonReporter.fileName, mode === "garbage" ? "not json" : process.env.FAKE_REPORT);
}
`;

const SOURCE = 'const a = b + c;\nconst s = "x";\nconst t = u * v;\n';

function mutant(
  id: string,
  mutatorName: string,
  replacement: string,
  line: number,
  column: number,
  endColumn: number,
  status: string,
) {
  return {
    id,
    mutatorName,
    replacement,
    status,
    location: { start: { line, column }, end: { line, column: endColumn } },
  };
}

const REPORT = {
  files: {
    "src/math.ts": {
      source: SOURCE,
      mutants: [
        mutant("1", "ArithmeticOperator", "-", 1, 13, 14, "Survived"),
        mutant("2", "StringLiteral", '""', 2, 11, 14, "NoCoverage"),
        mutant("3", "ArithmeticOperator", "/", 3, 13, 14, "Killed"),
      ],
    },
  },
};

let root: string;
let bin: string;
let argvFile: string;
let repoDir: string;
let stateDir: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "temper-scout-"));
  bin = join(root, "bin");
  await mkdir(bin);
  const script = join(root, "fake-tool.mjs");
  await writeFile(script, FAKE_TOOL);
  for (const name of ["npx", "npm"]) {
    await writeFile(join(bin, name), `#!/bin/sh\nexec '${process.execPath}' '${script}' "$@"\n`, { mode: 0o755 });
  }
  argvFile = join(root, "argv.json");
  repoDir = join(root, "repo");
  stateDir = join(root, "state");
  await mkdir(repoDir);
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

function fakeEnv(extra: Record<string, string> = {}): Record<string, string> {
  return { PATH: `${bin}:${process.env["PATH"] ?? ""}`, FAKE_ARGV_FILE: argvFile, ...extra };
}

function makeConfig(overrides: Partial<TemperConfig> = {}): TemperConfig {
  return {
    repoDir,
    stateDir,
    runsDir: join(root, "runs"),
    runner: "jest",
    env: fakeEnv(),
    mutate: ["src/**/*.ts"],
    allowedTestDir: "tests/mutants",
    tsconfig: null,
    testTimeoutMs: 60_000,
    concurrency: null,
    checks: [],
    format: null,
    crew: {
      maxMutants: 200,
      maxHours: null,
      maxAttempts: 2,
      pauseMs: 0,
      writer: {
        command: "tirion",
        commandArgs: [],
        provider: "claude_code",
        model: "claude-haiku-5-5",
        timeoutSec: 600,
        passEnv: [],
      },
    },
    publish: null,
    ...overrides,
  };
}

async function readArgv(): Promise<{ args: string[]; cwd: string }> {
  return JSON.parse(await readFile(argvFile, "utf8"));
}

async function writeModule(name: string, version: string): Promise<void> {
  const dir = join(repoDir, "node_modules", name);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "package.json"), JSON.stringify({ name, version }));
}

async function gitRun(args: string[]): Promise<void> {
  const result = await runCommand({
    command: "git",
    args: ["-c", "user.name=temper", "-c", "user.email=temper@example.com", ...args],
    cwd: repoDir,
    timeoutMs: 30_000,
  });
  if (result.exitCode !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

async function commitRepo(): Promise<void> {
  await gitRun(["init", "-q"]);
  await gitRun(["add", "-A"]);
  await gitRun(["commit", "-q", "--allow-empty", "-m", "init"]);
}

async function healthyRepo(): Promise<void> {
  await writeFile(join(repoDir, "package.json"), "{}");
  await writeModule("jest", "29.7.0");
  await writeModule("@stryker-mutator/core", STRYKER_VERSION);
  await commitRepo();
}

function checkNamed(report: PreflightReport, name: string) {
  return report.checks.find((c) => c.name === name);
}

describe("preflight", () => {
  it("passes a healthy clean git repo", async () => {
    await healthyRepo();
    const report = await preflight(makeConfig());
    expect(report.ok).toBe(true);
    expect(checkNamed(report, "repo")).toMatchObject({ status: "ok" });
    expect(checkNamed(report, "clean tree")).toMatchObject({ status: "ok" });
    expect(checkNamed(report, "package.json")).toMatchObject({ status: "ok" });
    expect(checkNamed(report, "test runner")).toMatchObject({ status: "ok", detail: "jest 29.7.0" });
    expect(checkNamed(report, "stryker")).toMatchObject({ status: "ok" });
    expect(checkNamed(report, "tooling mismatch")).toMatchObject({ status: "ok" });
    expect(checkNamed(report, "node")).toMatchObject({ status: "ok" });
  });

  it("fails a plain directory that is not a git work tree", async () => {
    const report = await preflight(makeConfig());
    expect(report.ok).toBe(false);
    expect(checkNamed(report, "repo")).toMatchObject({ status: "fail" });
    expect(checkNamed(report, "clean tree")).toMatchObject({ status: "warn" });
  });

  it("fails a repo directory that does not exist", async () => {
    const report = await preflight(makeConfig({ repoDir: join(root, "missing") }));
    expect(report.ok).toBe(false);
    expect(checkNamed(report, "repo")).toMatchObject({ status: "fail", detail: expect.stringContaining("does not exist") });
  });

  it("warns about a dirty tree and counts the dirty paths without failing", async () => {
    await healthyRepo();
    await writeFile(join(repoDir, "a.txt"), "x");
    await writeFile(join(repoDir, "b.txt"), "y");
    const report = await preflight(makeConfig());
    expect(report.ok).toBe(true);
    expect(checkNamed(report, "clean tree")).toMatchObject({
      status: "warn",
      detail: expect.stringContaining("2 path(s)"),
    });
  });

  it("fails when package.json is missing", async () => {
    await writeModule("jest", "29.7.0");
    await commitRepo();
    const report = await preflight(makeConfig());
    expect(checkNamed(report, "package.json")).toMatchObject({ status: "fail" });
    expect(report.ok).toBe(false);
  });

  it("fails when jest is not installed", async () => {
    await writeFile(join(repoDir, "package.json"), "{}");
    await commitRepo();
    const report = await preflight(makeConfig());
    expect(checkNamed(report, "test runner")).toMatchObject({ status: "fail", detail: "jest is not installed" });
  });

  it("warns that Stryker is missing and names the install command", async () => {
    await writeFile(join(repoDir, "package.json"), "{}");
    await writeModule("jest", "29.7.0");
    await commitRepo();
    const report = await preflight(makeConfig());
    expect(checkNamed(report, "stryker")).toMatchObject({
      status: "warn",
      detail: expect.stringContaining("run: temper install-tooling"),
    });
    expect(report.ok).toBe(true);
  });

  it("warns when the installed Stryker version differs from the pinned one", async () => {
    await writeFile(join(repoDir, "package.json"), "{}");
    await writeModule("jest", "29.7.0");
    await writeModule("@stryker-mutator/core", "9.0.0");
    await commitRepo();
    const report = await preflight(makeConfig());
    expect(checkNamed(report, "stryker")).toMatchObject({ status: "warn", detail: expect.stringContaining("9.0.0") });
  });

  it("fails Mocha 12 when the Stryker Mocha runner is installed", async () => {
    await writeFile(join(repoDir, "package.json"), "{}");
    await writeModule("mocha", "12.0.0");
    await writeModule("@stryker-mutator/mocha-runner", STRYKER_VERSION);
    await commitRepo();
    const report = await preflight(makeConfig());
    expect(checkNamed(report, "tooling mismatch")).toMatchObject({
      status: "fail",
      detail: expect.stringContaining("cannot load Mocha 12"),
    });
    expect(report.ok).toBe(false);
  });

  it("accepts Mocha 12 without the Stryker Mocha runner, and Mocha 11 with it", async () => {
    await writeFile(join(repoDir, "package.json"), "{}");
    await writeModule("mocha", "12.0.0");
    await commitRepo();
    expect(checkNamed(await preflight(makeConfig()), "tooling mismatch")).toMatchObject({ status: "ok" });

    await writeModule("mocha", "11.7.0");
    await writeModule("@stryker-mutator/mocha-runner", STRYKER_VERSION);
    expect(checkNamed(await preflight(makeConfig()), "tooling mismatch")).toMatchObject({ status: "ok" });
  });
});

describe("strykerConfigFor", () => {
  it("builds the base options without a checker or Jest config", () => {
    const options = strykerConfigFor(makeConfig(), "/state/report.json");
    expect(options).toEqual({
      testRunner: "jest",
      mutate: ["src/**/*.ts"],
      coverageAnalysis: "perTest",
      reporters: ["json"],
      jsonReporter: { fileName: "/state/report.json" },
      concurrency: Math.max(1, cpus().length - 2),
      timeoutMS: 15000,
    });
  });

  it("uses the configured number of workers instead of the core count", () => {
    expect(strykerConfigFor(makeConfig({ concurrency: 3 }), "/state/report.json")).toMatchObject({ concurrency: 3 });
    expect(strykerConfigFor(makeConfig({ concurrency: 1 }), "/state/report.json")).toMatchObject({ concurrency: 1 });
  });

  it("falls back to every core but two when concurrency is null", () => {
    const options = strykerConfigFor(makeConfig({ concurrency: null }), "/state/report.json");
    expect(options).toMatchObject({ concurrency: Math.max(1, cpus().length - 2) });
  });

  it("adds the TypeScript checker when tsconfig is set", () => {
    const options = strykerConfigFor(makeConfig({ tsconfig: "tsconfig.json" }), "/state/report.json");
    expect(options).toMatchObject({ checkers: ["typescript"], tsconfigFile: "tsconfig.json" });
  });

  it("points Jest at a config file found in the repo", async () => {
    await writeFile(join(repoDir, "jest.config.mjs"), "export default {};");
    const options = strykerConfigFor(makeConfig(), "/state/report.json");
    expect(options).toMatchObject({ jest: { configFile: "jest.config.mjs" } });
  });
});

describe("runScout", () => {
  it("writes the configured number of workers into the Stryker config file it runs", async () => {
    const config = makeConfig({ concurrency: 2, env: fakeEnv({ FAKE_REPORT: JSON.stringify(REPORT) }) });
    await runScout(config);
    const written = JSON.parse(await readFile(join(stateDir, "stryker.config.json"), "utf8"));
    expect(written.concurrency).toBe(2);
  });

  it("runs Stryker, scores and ranks the mutants, and writes scout.json", async () => {
    const config = makeConfig({ env: fakeEnv({ FAKE_REPORT: JSON.stringify(REPORT) }) });
    const result = await runScout(config);

    expect(result.reportPath).toBe(join(stateDir, "stryker-report.json"));
    expect(result.scoutPath).toBe(join(stateDir, "scout.json"));
    expect(result.score).toEqual({ killed: 1, timeout: 0, survived: 1, noCoverage: 1, valid: 3, score: 33.33 });
    expect(result.ranked.map((m) => m.id)).toEqual(["1", "2"]);
    expect(result.ranked[0]).toMatchObject({ file: "src/math.ts", original: "+", replacement: "-" });

    const scout = JSON.parse(await readFile(result.scoutPath, "utf8"));
    expect(scout.score).toEqual(result.score);
    expect(scout.mutants.map((m: { id: string }) => m.id)).toEqual(["1", "2"]);
    expect(typeof scout.generatedAt).toBe("string");
  });

  it("passes the Stryker config file to npx and keeps every write out of the repo", async () => {
    const config = makeConfig({ env: fakeEnv({ FAKE_REPORT: JSON.stringify(REPORT) }) });
    await runScout(config);

    const configPath = join(stateDir, "stryker.config.json");
    expect(await readArgv()).toEqual({ args: ["stryker", "run", configPath], cwd: await realpath(repoDir) });
    const written = JSON.parse(await readFile(configPath, "utf8"));
    expect(written).toMatchObject({ testRunner: "jest", jsonReporter: { fileName: join(stateDir, "stryker-report.json") } });
    expect(await readdir(repoDir)).toEqual([]);
  });

  it("throws with the last lines of output when Stryker exits non-zero", async () => {
    const config = makeConfig({ env: fakeEnv({ FAKE_MODE: "fail" }) });
    await expect(runScout(config)).rejects.toThrow(/exited with code 3[\s\S]*boom/);
  });

  it("removes the temporary folder Stryker leaves in the repo after a failed run", async () => {
    await mkdir(join(repoDir, ".stryker-tmp"));
    const config = makeConfig({ env: fakeEnv({ FAKE_MODE: "fail" }) });
    await expect(runScout(config)).rejects.toThrow(/exited with code 3/);
    expect(existsSync(join(repoDir, ".stryker-tmp"))).toBe(false);
  });

  it("throws when the run exceeds its timeout", async () => {
    const config = makeConfig({ env: fakeEnv({ FAKE_MODE: "sleep" }) });
    await expect(runScout(config, { timeoutMs: 500 })).rejects.toThrow(/timed out/);
  });

  it("throws when the report cannot be parsed", async () => {
    const config = makeConfig({ env: fakeEnv({ FAKE_MODE: "garbage" }) });
    await expect(runScout(config)).rejects.toThrow(/cannot read Stryker report/);
  });
});

describe("installTooling", () => {
  it("installs the pinned Stryker packages inside the repo", async () => {
    const result: ExecResult = await installTooling(makeConfig());
    expect(result.exitCode).toBe(0);
    expect(await readArgv()).toEqual({
      args: [
        "install",
        "--no-save",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        `@stryker-mutator/core@${STRYKER_VERSION}`,
        `@stryker-mutator/jest-runner@${STRYKER_VERSION}`,
      ],
      cwd: await realpath(repoDir),
    });
  });

  it("adds the TypeScript checker when tsconfig is set", async () => {
    await installTooling(makeConfig({ tsconfig: "tsconfig.json" }));
    const { args } = await readArgv();
    expect(args.slice(-1)).toEqual([`@stryker-mutator/typescript-checker@${STRYKER_VERSION}`]);
    expect(args).toHaveLength(8);
  });

  it("returns the exit status of a failed install", async () => {
    const result = await installTooling(makeConfig({ env: fakeEnv({ FAKE_MODE: "fail" }) }));
    expect(result.exitCode).toBe(3);
    expect(result.stderr).toContain("boom");
  });
});
