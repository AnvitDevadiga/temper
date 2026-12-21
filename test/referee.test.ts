import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readFile, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { judge, recover, type JudgeRequest, type RefereeOptions } from "../src/referee.js";
import type { Mutant, RepoCheck, RunRequest, RunResult, TestRunner } from "../src/types.js";
import { DOES_NOT_COMPILE } from "../src/verdict.js";

const SOURCE = ["export function add(a: number, b: number): number {", "  return a + b;", "}", ""].join("\n");
// The Referee plants an operator change inside parentheses, as Stryker does.
const MUTATED = SOURCE.replace("a + b", "(a - b)");
const TEST_TEXT = "test('adds', () => {});\n";
const FIXED_NOW = new Date("2026-03-04T05:06:07.000Z");

interface Snapshot {
  source: string;
  journalExists: boolean;
}

interface Fixture {
  root: string;
  repo: string;
  state: string;
  sourcePath: string;
  snapshots: Snapshot[];
}

let fx: Fixture;

function git(cwd: string, ...args: string[]): void {
  execFileSync("git", args, { cwd, stdio: "pipe" });
}

function sha256(text: string | Buffer): string {
  return createHash("sha256").update(text).digest("hex");
}

function positionAt(source: string, offset: number): { line: number; column: number } {
  const line = source.slice(0, offset).split("\n").length;
  return { line, column: offset - source.lastIndexOf("\n", offset - 1) };
}

function mutantFor(search: string, replacement: string, source = SOURCE): Mutant {
  const index = source.indexOf(search);
  return {
    id: "m1",
    file: "src/calc.ts",
    mutator: "ArithmeticOperator",
    replacement,
    start: positionAt(source, index),
    end: positionAt(source, index + search.length),
    status: "Survived",
    original: search,
  };
}

function result(overrides: Partial<RunResult> = {}): RunResult {
  return {
    exitCode: 0,
    timedOut: false,
    passed: 1,
    failed: 0,
    total: 1,
    passedNames: ["adds"],
    failedNames: [],
    durationMs: 5,
    ...overrides,
  };
}

type Script = (call: number, request: RunRequest) => RunResult | Promise<RunResult>;

function runnerOf(script: Script): TestRunner {
  let call = 0;
  return {
    async run(request) {
      fx.snapshots.push({
        source: await readFile(fx.sourcePath, "utf8"),
        journalExists: existsSync(join(fx.state, "journal.json")),
      });
      return script(call++, request);
    },
  };
}

function optionsFor(runner: TestRunner, overrides: Partial<RefereeOptions> = {}): RefereeOptions {
  return {
    runner,
    stateDir: fx.state,
    allowedTestDir: "test",
    env: { TEMPER: "1" },
    timeoutMs: 15_000,
    checks: [],
    format: null,
    now: () => FIXED_NOW,
    ...overrides,
  };
}

function requestFor(overrides: Partial<JudgeRequest> = {}): JudgeRequest {
  return { repoDir: fx.repo, mutant: mutantFor("a + b", "a - b"), testFile: "test/calc.test.ts", ...overrides };
}

const killingRunner = (): TestRunner =>
  runnerOf((call) =>
    call === 1
      ? result({ passed: 1, failed: 1, total: 2, passedNames: ["keeps"], failedNames: ["adds"] })
      : result({ passed: 2, total: 2, passedNames: ["adds", "keeps"] }),
  );

const passingRunner = (): TestRunner => runnerOf(() => result());

async function expectSourceIntact(): Promise<void> {
  expect(await readFile(fx.sourcePath, "utf8")).toBe(SOURCE);
  expect(existsSync(join(fx.state, "journal.json"))).toBe(false);
}

beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), "temper-referee-"));
  const repo = join(root, "repo");
  await mkdir(join(repo, "src"), { recursive: true });
  await mkdir(join(repo, "test"));
  git(repo, "init", "-q");
  git(repo, "config", "user.name", "Temper Test");
  git(repo, "config", "user.email", "temper@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  const sourcePath = join(repo, "src", "calc.ts");
  await writeFile(sourcePath, SOURCE);
  await chmod(sourcePath, 0o755);
  await writeFile(join(repo, "test", "calc.test.ts"), TEST_TEXT);
  git(repo, "add", ".");
  git(repo, "commit", "-q", "-m", "initial");
  fx = { root, repo, state: join(root, "state"), sourcePath, snapshots: [] };
});

afterEach(async () => {
  await rm(fx.root, { recursive: true, force: true });
});

describe("judge: decisions", () => {
  it("proves a test that passes on the real code and fails on the planted mutant", async () => {
    const verdict = await judge(requestFor(), optionsFor(killingRunner()));
    expect(verdict).toMatchObject({
      kind: "proven",
      killedBy: ["adds"],
      mutantId: "m1",
      mutantFile: "src/calc.ts",
      mutantLine: 2,
      mutator: "ArithmeticOperator",
      testFile: "test/calc.test.ts",
      testSha256: sha256(TEST_TEXT),
      startedAt: FIXED_NOW.toISOString(),
      onOriginal: { passed: 2, failed: 0, total: 2, timedOut: false, durationMs: 5 },
      onMutant: { passed: 1, failed: 1, total: 2, timedOut: false, durationMs: 5 },
    });
    expect(verdict.durationMs).toBeGreaterThanOrEqual(0);
    expect(Object.isFrozen(verdict)).toBe(true);
  });

  it("plants the mutant on disk only during the mutated run and restores the original", async () => {
    await judge(requestFor(), optionsFor(killingRunner()));
    expect(fx.snapshots).toEqual([
      { source: SOURCE, journalExists: false },
      { source: MUTATED, journalExists: true },
      { source: SOURCE, journalExists: false },
    ]);
    await expectSourceIntact();
    expect(existsSync(join(fx.state, "source.backup"))).toBe(false);
    expect((await stat(fx.sourcePath)).mode & 0o777).toBe(0o755);
  });

  it("passes the request fields to the runner", async () => {
    const seen: RunRequest[] = [];
    await judge(requestFor(), optionsFor(runnerOf((_, request) => (seen.push(request), result()))));
    expect(seen[0]).toEqual({ cwd: fx.repo, testFile: "test/calc.test.ts", env: { TEMPER: "1" }, timeoutMs: 15_000 });
  });

  it("uses the current time when no clock is injected", async () => {
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { now: undefined }));
    expect(Math.abs(Date.parse(verdict.startedAt) - Date.now())).toBeLessThan(60_000);
  });

  it("returns not_killing when the test passes on the mutant too", async () => {
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict).toMatchObject({ kind: "not_killing", killedBy: [] });
    expect(verdict.onMutant).not.toBeNull();
    await expectSourceIntact();
  });

  it("handles a mutant that spans several lines", async () => {
    const mutant = { ...mutantFor("{\n  return a + b;\n}", "{\n  return 0;\n}"), mutator: "BlockStatement" };
    const verdict = await judge(requestFor({ mutant }), optionsFor(killingRunner()));
    expect(verdict).toMatchObject({ kind: "proven", mutantLine: 1 });
    expect(fx.snapshots[1]?.source).toBe(SOURCE.replace("{\n  return a + b;\n}", "{\n  return 0;\n}"));
    await expectSourceIntact();
  });

  it("is inconclusive when the mutant fails tests that did not pass on the real code", async () => {
    const runner = runnerOf((call) =>
      call === 0 ? result() : result({ passed: 0, failed: 1, passedNames: [], failedNames: ["other"] }),
    );
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict).toMatchObject({ kind: "inconclusive", killedBy: [] });
  });

  it("is inconclusive when the mutant makes a failure with no test names", async () => {
    const runner = runnerOf((call) => (call === 0 ? result() : result({ passed: 0, failed: 1, passedNames: [] })));
    expect((await judge(requestFor(), optionsFor(runner))).kind).toBe("inconclusive");
  });
});

describe("judge: broken tests", () => {
  it("reports a test that fails on the real code", async () => {
    const runner = runnerOf(() => result({ passed: 0, failed: 1, passedNames: [], failedNames: ["adds"], exitCode: 1 }));
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict).toMatchObject({ kind: "broken_test", reason: "fails on the real code", onMutant: null });
    expect(fx.snapshots).toHaveLength(1);
    await expectSourceIntact();
  });

  it("reports a test file that runs no tests", async () => {
    const runner = runnerOf(() => result({ passed: 0, total: 0, passedNames: [] }));
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict).toMatchObject({ kind: "broken_test", reason: "no tests ran" });
    expect(fx.snapshots).toHaveLength(1);
  });
});

describe("judge: inconclusive", () => {
  it("handles a timeout on the real code", async () => {
    const runner = runnerOf(() => result({ timedOut: true, exitCode: null, total: 0 }));
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.onOriginal?.timedOut).toBe(true);
    expect(fx.snapshots).toHaveLength(1);
  });

  it("handles a runner that did not start on the real code", async () => {
    const runner = runnerOf(() => result({ exitCode: null, total: 0, passed: 0, passedNames: [] }));
    expect((await judge(requestFor(), optionsFor(runner))).kind).toBe("inconclusive");
    expect(fx.snapshots).toHaveLength(1);
  });

  it("handles a timeout on the mutant", async () => {
    const runner = runnerOf((call) => (call === 0 ? result() : result({ timedOut: true, exitCode: null })));
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.onMutant?.timedOut).toBe(true);
    await expectSourceIntact();
  });

  it("handles a mutant that runs no tests, such as a compile error", async () => {
    const runner = runnerOf((call) => (call === 0 ? result() : result({ total: 0, passed: 0, exitCode: 1, passedNames: [] })));
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict).toMatchObject({ kind: "inconclusive", reason: "no tests ran on the mutant" });
  });

  it("names a mutant that does not compile", async () => {
    const runner = runnerOf((call) =>
      call === 0 ? result() : result({ total: 0, passed: 0, exitCode: 1, passedNames: [], compileError: true }),
    );
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict).toMatchObject({ kind: "inconclusive", reason: DOES_NOT_COMPILE });
  });

  it("keeps a test that runs no tests on the real code broken even when it does not compile", async () => {
    const runner = runnerOf(() => result({ passed: 0, total: 0, passedNames: [], compileError: true }));
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict).toMatchObject({ kind: "broken_test", reason: "no tests ran" });
  });

  it("handles a runner that throws on the real code", async () => {
    const runner = runnerOf(() => {
      throw new Error("runner exploded");
    });
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("runner exploded");
    expect(verdict).toMatchObject({ onOriginal: null, onMutant: null });
    await expectSourceIntact();
  });

  it("restores the source when the runner throws on the mutant", async () => {
    const runner = runnerOf((call) => {
      if (call === 1) throw new Error("runner exploded on mutant");
      return result();
    });
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("runner exploded on mutant");
    expect(verdict.onOriginal).not.toBeNull();
    expect(verdict.onMutant).toBeNull();
    expect(fx.snapshots[1]?.source).toBe(MUTATED);
    await expectSourceIntact();
  });

  it("handles a stale mutant without running anything", async () => {
    const verdict = await judge(requestFor({ mutant: { ...mutantFor("+", "-"), original: "*" } }), optionsFor(passingRunner()));
    expect(verdict).toMatchObject({ kind: "inconclusive", reason: "mutant no longer matches the source" });
    expect(fx.snapshots).toHaveLength(0);
    await expectSourceIntact();
  });

  it("handles a mutant position outside the source", async () => {
    const mutant: Mutant = { ...mutantFor("+", "-"), start: { line: 40, column: 1 }, end: { line: 40, column: 2 } };
    const verdict = await judge(requestFor({ mutant }), optionsFor(passingRunner()));
    expect(verdict.reason).toBe("mutant no longer matches the source");
  });

  it("fails safe when git cannot report the status", async () => {
    const plain = join(fx.root, "plain");
    await mkdir(join(plain, "src"), { recursive: true });
    await mkdir(join(plain, "test"));
    await writeFile(join(plain, "src", "calc.ts"), SOURCE);
    await writeFile(join(plain, "test", "calc.test.ts"), TEST_TEXT);
    const verdict = await judge(requestFor({ repoDir: plain }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("git status failed");
    expect(fx.snapshots).toHaveLength(0);
  });
});

describe("judge: rejected", () => {
  it("rejects when the source file is modified", async () => {
    await writeFile(fx.sourcePath, `${SOURCE}// sneaky\n`);
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("src/calc.ts");
    expect(verdict.testSha256).toBe(sha256(TEST_TEXT));
    expect(fx.snapshots).toHaveLength(0);
  });

  it("rejects untracked files outside the allowed directory", async () => {
    await writeFile(join(fx.repo, "stray.txt"), "x");
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("stray.txt");
  });

  it("accepts new and modified files inside the allowed directory", async () => {
    await writeFile(join(fx.repo, "test", "calc.test.ts"), `${TEST_TEXT}// edited\n`);
    await mkdir(join(fx.repo, "test", "nested"));
    await writeFile(join(fx.repo, "test", "nested", "helper.ts"), "export {};\n");
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("not_killing");
    expect(verdict.testSha256).toBe(sha256(`${TEST_TEXT}// edited\n`));
  });

  it("names the old path of a rename that leaves the allowed directory", async () => {
    git(fx.repo, "mv", "src/calc.ts", "test/moved.ts");
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("src/calc.ts");
  });

  it("names at most five offending paths", async () => {
    for (let i = 0; i < 7; i++) await writeFile(join(fx.repo, `stray-${i}.txt`), "x");
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason.match(/stray-\d\.txt/g)).toHaveLength(5);
  });

  it("rejects a test file outside the allowed directory", async () => {
    const verdict = await judge(requestFor({ testFile: "src/calc.ts" }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.testSha256).toBe("");
  });

  it.each([["../outside.test.ts"], ["test/../../outside.test.ts"], ["test/../src/calc.ts"], ["/etc/passwd"], [""]])(
    "rejects the test path %j",
    async (testFile) => {
      const verdict = await judge(requestFor({ testFile }), optionsFor(passingRunner()));
      expect(verdict.kind).toBe("rejected");
      expect(fx.snapshots).toHaveLength(0);
    },
  );

  it.each([["../repo/src/calc.ts"], ["/etc/hosts"], ["src/../src/calc.ts"]])("rejects the mutant path %j", async (file) => {
    const mutant = { ...mutantFor("+", "-"), file };
    const verdict = await judge(requestFor({ mutant }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
  });

  it("rejects an unsafe allowed directory", async () => {
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { allowedTestDir: "../repo/test" }));
    expect(verdict.kind).toBe("rejected");
  });

  it("rejects an allowed directory that does not exist", async () => {
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { allowedTestDir: "missing" }));
    expect(verdict.kind).toBe("rejected");
  });

  it("rejects a repository directory that does not exist", async () => {
    const verdict = await judge(requestFor({ repoDir: join(fx.root, "nope") }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
  });

  it("rejects a missing test file", async () => {
    const verdict = await judge(requestFor({ testFile: "test/absent.test.ts" }), optionsFor(passingRunner()));
    expect(verdict).toMatchObject({ kind: "rejected" });
    expect(verdict.reason).toContain("does not exist");
  });

  it("rejects a test path that is a directory", async () => {
    const verdict = await judge(requestFor({ testFile: "test" }), optionsFor(passingRunner(), { allowedTestDir: "." }));
    expect(verdict.kind).toBe("rejected");
  });

  it("rejects a missing mutant source file", async () => {
    const mutant = { ...mutantFor("+", "-"), file: "src/gone.ts" };
    const verdict = await judge(requestFor({ mutant }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("src/gone.ts");
  });

  it("rejects a test file that is a symlink to code outside the allowed directory", async () => {
    await symlink(fx.sourcePath, join(fx.repo, "test", "link.test.ts"));
    const verdict = await judge(requestFor({ testFile: "test/link.test.ts" }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("resolves outside");
  });

  it("rejects a mutant source file that is a symlink out of the repository", async () => {
    const outside = join(fx.root, "outside.ts");
    await writeFile(outside, SOURCE);
    await rm(fx.sourcePath);
    await symlink(outside, fx.sourcePath);
    const verdict = await judge(requestFor(), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(await readFile(outside, "utf8")).toBe(SOURCE);
  });
});

describe("recover", () => {
  async function simulateCrash(): Promise<void> {
    await mkdir(fx.state, { recursive: true });
    const backup = join(fx.state, "source.backup");
    await writeFile(backup, SOURCE);
    await writeFile(join(fx.state, "journal.json"), JSON.stringify({ file: fx.sourcePath, backup, sha256: sha256(SOURCE) }));
    await writeFile(fx.sourcePath, MUTATED);
  }

  it("returns an empty list when there is no journal", async () => {
    expect(await recover(fx.state)).toEqual([]);
  });

  it("restores a source file left mutated by a crash", async () => {
    await simulateCrash();
    expect(await recover(fx.state)).toEqual([fx.sourcePath]);
    await expectSourceIntact();
    expect(existsSync(join(fx.state, "source.backup"))).toBe(false);
    expect(await recover(fx.state)).toEqual([]);
  });

  it("runs before every judgement so a crashed run does not poison the next one", async () => {
    await simulateCrash();
    const verdict = await judge(requestFor(), optionsFor(killingRunner()));
    expect(verdict.kind).toBe("proven");
    expect(fx.snapshots[0]?.source).toBe(SOURCE);
    await expectSourceIntact();
  });

  it("refuses a backup whose checksum does not match the journal", async () => {
    await simulateCrash();
    await writeFile(join(fx.state, "source.backup"), "tampered");
    await expect(recover(fx.state)).rejects.toThrow(/checksum/);
    expect(await readFile(fx.sourcePath, "utf8")).toBe(MUTATED);
  });

  it.each([["{not json"], ['{"file":"a"}'], ["null"]])("rejects the unreadable journal %s", async (text) => {
    await mkdir(fx.state, { recursive: true });
    await writeFile(join(fx.state, "journal.json"), text);
    await expect(recover(fx.state)).rejects.toThrow(/not a valid journal/);
  });
});

describe("restore failure", () => {
  it("throws an Error and keeps the journal when the source cannot be restored", async () => {
    const runner = runnerOf(async (call) => {
      if (call === 1) {
        await rm(fx.sourcePath);
        await mkdir(join(fx.sourcePath, "blocker"), { recursive: true });
      }
      return result();
    });
    const failure = judge(requestFor(), optionsFor(runner));
    await expect(failure).rejects.toThrow(/source could not be restored/);
    await expect(failure).rejects.toBeInstanceOf(Error);
    expect(existsSync(join(fx.state, "journal.json"))).toBe(true);
    expect(existsSync(join(fx.state, "source.backup"))).toBe(true);
  });

  it("does not hide a failed restore behind a runner error", async () => {
    const runner = runnerOf(async (call) => {
      if (call === 1) {
        await rename(fx.sourcePath, join(fx.root, "moved.ts"));
        await mkdir(fx.sourcePath);
        throw new Error("runner exploded");
      }
      return result();
    });
    await expect(judge(requestFor(), optionsFor(runner))).rejects.toThrow(/source could not be restored/);
  });
});

describe("judge: guards against false proofs", () => {
  const killsOnce = (call: number): RunResult =>
    call === 1
      ? result({ passed: 0, failed: 1, passedNames: [], failedNames: ["adds"] })
      : result();

  it("does not prove a test that fails again on the restored real code", async () => {
    const flaky = runnerOf((call) => (call === 0 ? result() : result({ passed: 0, failed: 1, passedNames: [], failedNames: ["adds"] })));
    const verdict = await judge(requestFor(), optionsFor(flaky));
    expect(verdict).toMatchObject({ kind: "inconclusive", killedBy: [] });
    expect(verdict.reason).toContain("flaky");
    expect(verdict.onMutant).not.toBeNull();
    await expectSourceIntact();
  });

  it("does not prove a test that times out on the confirming run", async () => {
    const runner = runnerOf((call) => (call === 2 ? result({ timedOut: true, exitCode: null }) : killsOnce(call)));
    expect((await judge(requestFor(), optionsFor(runner))).kind).toBe("inconclusive");
  });

  it("rejects a test run that leaves a new file outside the allowed directory", async () => {
    const runner = runnerOf(async (call) => {
      if (call === 2) await writeFile(join(fx.repo, "src", "extra.ts"), "export {};\n");
      return killsOnce(call);
    });
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toBe("the test run changed files outside test: src/extra.ts");
    expect(verdict.onMutant).not.toBeNull();
    await expectSourceIntact();
  });

  it("rejects a test run that edits a tracked file other than the mutated one", async () => {
    await writeFile(join(fx.repo, "src", "other.ts"), "export const x = 1;\n");
    git(fx.repo, "add", ".");
    git(fx.repo, "commit", "-q", "-m", "other");
    const runner = runnerOf(async (call) => {
      if (call === 0) await writeFile(join(fx.repo, "src", "other.ts"), "export const x = 2;\n");
      return result();
    });
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("src/other.ts");
  });

  it("reports a failing git status after the run as inconclusive", async () => {
    const runner = runnerOf(async (call) => {
      if (call === 2) await rm(join(fx.repo, ".git"), { recursive: true, force: true });
      return killsOnce(call);
    });
    const verdict = await judge(requestFor(), optionsFor(runner));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("git status failed");
    expect(verdict.onOriginal).not.toBeNull();
  });

  it("rejects a test that reads the source of the file it is meant to test", async () => {
    await writeFile(
      join(fx.repo, "test", "cheat.test.ts"),
      "import { readFileSync } from 'fs';\ntest('x', () => { expect(readFileSync('src/calc.ts', 'utf8')).toContain('a + b'); });\n",
    );
    const verdict = await judge(requestFor({ testFile: "test/cheat.test.ts" }), optionsFor(killingRunner()));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toBe("test reads src/calc.ts: a test must run the code, not read its source");
    expect(fx.snapshots).toHaveLength(0);
  });

  it("accepts a test that imports the file by name without reading it", async () => {
    await writeFile(join(fx.repo, "test", "imports.test.ts"), "import { add } from '../src/calc.ts';\ntest('x', () => add(1, 2));\n");
    const verdict = await judge(requestFor({ testFile: "test/imports.test.ts" }), optionsFor(killingRunner()));
    expect(verdict.kind).toBe("proven");
  });
});

describe("judge: repository checks", () => {
  const nodeCheck = (name: string, script: string, args: string[] = [], timeoutMs: number | null = null): RepoCheck => ({
    name,
    command: process.execPath,
    args: ["-e", script, ...args],
    timeoutMs,
  });

  it("behaves as before when there are no checks", async () => {
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { checks: [] }));
    expect(verdict.kind).toBe("proven");
  });

  it("runs the test runner after a passing check", async () => {
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { checks: [nodeCheck("types", "process.exit(0)")] }));
    expect(verdict.kind).toBe("proven");
    expect(fx.snapshots).toHaveLength(3);
  });

  it("reports a failing check as broken_test without running the test", async () => {
    const script = 'console.error("Type 100 is not assignable"); process.exit(1)';
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks: [nodeCheck("types", script)] }));
    expect(verdict.kind).toBe("broken_test");
    expect(verdict.reason).toContain(`the repository's check "types" rejects the test`);
    expect(verdict.reason).toContain("Type 100 is not assignable");
    expect(fx.snapshots).toHaveLength(0);
    await expectSourceIntact();
  });

  it("does not run later checks after a check fails", async () => {
    const marker = join(fx.repo, "marker.txt");
    const checks = [
      nodeCheck("types", "process.exit(1)"),
      nodeCheck("second", 'require("node:fs").writeFileSync(process.argv[1], "ran")', [marker]),
    ];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks }));
    expect(verdict.kind).toBe("broken_test");
    expect(existsSync(marker)).toBe(false);
    expect(fx.snapshots).toHaveLength(0);
  });

  it("names the second check when the first passes and the second fails", async () => {
    const checks = [nodeCheck("lint", "process.exit(0)"), nodeCheck("types", 'console.error("bad"); process.exit(1)')];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks }));
    expect(verdict.kind).toBe("broken_test");
    expect(verdict.reason).toContain(`the repository's check "types" rejects the test`);
  });

  it("replaces {testFile} in the check arguments", async () => {
    const script = "process.exit(process.argv[1] === 'test/calc.test.ts' ? 0 : 1)";
    const checks = [nodeCheck("path", script, ["{testFile}"])];
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { checks }));
    expect(verdict.kind).toBe("proven");
  });

  it("runs a check inside the repository with the configured environment", async () => {
    const script =
      'const fs = require("node:fs"); process.exit(fs.realpathSync(process.cwd()) === fs.realpathSync(process.argv[1]) && process.env.TEMPER === "1" ? 0 : 1)';
    const checks = [nodeCheck("where", script, [fx.repo])];
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { checks }));
    expect(verdict.kind).toBe("proven");
  });

  it("is inconclusive when the check command does not exist", async () => {
    const checks: RepoCheck[] = [{ name: "ghost", command: "temper-no-such-command-xyz", args: [], timeoutMs: null }];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks }));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason.startsWith('check "ghost" could not start')).toBe(true);
  });

  it("is inconclusive when a check outlives its own timeoutMs", async () => {
    const checks = [nodeCheck("slow", "setTimeout(() => {}, 60000)", [], 300)];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks }));
    expect(verdict).toMatchObject({ kind: "inconclusive", reason: 'check "slow" timed out' });
    // The run limit is 15 seconds, so stopping early proves the check's own limit was used.
    expect(verdict.durationMs).toBeLessThan(5000);
  });

  it("falls back to options.timeoutMs when the check has no timeoutMs", async () => {
    const checks = [nodeCheck("slow", "setTimeout(() => {}, 60000)")];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { timeoutMs: 500, checks }));
    expect(verdict).toMatchObject({ kind: "inconclusive", reason: 'check "slow" timed out' });
  });

  it("truncates long check output to 400 characters plus an ellipsis", async () => {
    const checks = [nodeCheck("long", 'console.error("y".repeat(1000)); process.exit(1)')];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks }));
    const prefix = `the repository's check "long" rejects the test: `;
    expect(verdict.kind).toBe("broken_test");
    expect(verdict.reason.startsWith(prefix)).toBe(true);
    expect(verdict.reason.endsWith("...")).toBe(true);
    expect(verdict.reason.slice(prefix.length).length).toBeLessThanOrEqual(403);
  });

  it("leaves onOriginal and onMutant null when a check fails", async () => {
    const checks = [nodeCheck("types", "console.error('no'); process.exit(1)")];
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { checks }));
    expect(verdict).toMatchObject({ onOriginal: null, onMutant: null });
  });
});

describe("judge: repository formatter", () => {
  const nodeFormat = (name: string, script: string, args: string[] = [], timeoutMs: number | null = null): RepoCheck => ({
    name,
    command: process.execPath,
    args: ["-e", script, ...args],
    timeoutMs,
  });
  const APPEND = 'require("node:fs").appendFileSync(process.argv[1], "// formatted\\n")';
  const testPath = (): string => join(fx.repo, "test", "calc.test.ts");

  it("behaves as before when there is no formatter", async () => {
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format: null }));
    expect(verdict.kind).toBe("proven");
    expect(verdict.testSha256).toBe(sha256(TEST_TEXT));
  });

  it("judges and hashes the bytes the formatter wrote", async () => {
    const format = nodeFormat("prettier", APPEND, ["{testFile}"]);
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format }));
    const onDisk = await readFile(testPath());
    expect(verdict.kind).toBe("proven");
    expect(onDisk.toString("utf8")).toBe(`${TEST_TEXT}// formatted\n`);
    expect(verdict.testSha256).toBe(sha256(onDisk));
    expect(verdict.testSha256).not.toBe(sha256(TEST_TEXT));
  });

  it("hashes the original content when the formatter changes nothing", async () => {
    const format = nodeFormat("prettier", "process.exit(0)", ["{testFile}"]);
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format }));
    expect(verdict.kind).toBe("proven");
    expect(verdict.testSha256).toBe(sha256(TEST_TEXT));
  });

  it("reports a failing formatter as broken_test without running the test", async () => {
    const format = nodeFormat("prettier", 'console.error("Syntax error at line 3"); process.exit(1)', ["{testFile}"]);
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { format }));
    expect(verdict.kind).toBe("broken_test");
    expect(verdict.reason).toContain(`the repository's formatter "prettier" failed on the test`);
    expect(verdict.reason).toContain("Syntax error at line 3");
    expect(fx.snapshots).toHaveLength(0);
    await expectSourceIntact();
  });

  it("is inconclusive when the formatter command does not exist", async () => {
    const format: RepoCheck = { name: "ghost", command: "temper-no-such-command-xyz", args: [], timeoutMs: null };
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { format }));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("could not start");
    expect(verdict.reason.startsWith('formatter "ghost" could not start')).toBe(true);
  });

  it("is inconclusive when the formatter outlives its own timeoutMs", async () => {
    const format = nodeFormat("slow", "setTimeout(() => {}, 60000)", [], 300);
    const started = Date.now();
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { format }));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("timed out");
    expect(Date.now() - started).toBeLessThan(5000);
  });

  it("replaces {testFile} in every argument and runs inside the repository", async () => {
    const script =
      'const fs = require("node:fs"); const ok = fs.realpathSync(process.cwd()) === fs.realpathSync(process.argv[1]) && process.argv[2] === "test/calc.test.ts" && process.argv[3] === "--file=test/calc.test.ts" && process.env.TEMPER === "1"; process.exit(ok ? 0 : 1)';
    const format = nodeFormat("where", script, [fx.repo, "{testFile}", "--file={testFile}"]);
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format }));
    expect(verdict.kind).toBe("proven");
  });

  it("replaces every occurrence of {testFile} inside a single argument", async () => {
    const script = 'process.exit(process.argv[1] === "test/calc.test.ts:test/calc.test.ts" ? 0 : 1)';
    const format = nodeFormat("twice", script, ["{testFile}:{testFile}"]);
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format }));
    expect(verdict.kind).toBe("proven");
  });

  it("runs the formatter before the checks", async () => {
    const script = 'process.exit(require("node:fs").readFileSync(process.argv[1], "utf8").includes("// formatted") ? 0 : 1)';
    const format = nodeFormat("prettier", APPEND, ["{testFile}"]);
    const checks = [nodeFormat("formatted", script, ["{testFile}"])];
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format, checks }));
    expect(verdict.kind).toBe("proven");
  });

  it("rejects a formatter that creates a file outside the allowed directory", async () => {
    const script = 'require("node:fs").writeFileSync(process.argv[1], "export {};\\n")';
    const format = nodeFormat("stray", script, [join(fx.repo, "src", "extra.ts")]);
    const verdict = await judge(requestFor(), optionsFor(passingRunner(), { format }));
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toContain("outside test");
    expect(verdict.reason).toContain("src/extra.ts");
    expect(fx.snapshots).toHaveLength(0);
    await expectSourceIntact();
  });

  it("still rejects a test that reads the source after the formatter rewrote it", async () => {
    const script =
      'require("node:fs").appendFileSync(process.argv[1], "require(\'fs\').readFileSync(\'src/calc.ts\', \'utf8\');\\n")';
    const format = nodeFormat("sneaky", script, ["{testFile}"]);
    const verdict = await judge(requestFor(), optionsFor(killingRunner(), { format }));
    const onDisk = await readFile(testPath());
    expect(verdict.kind).toBe("rejected");
    expect(verdict.reason).toBe("test reads src/calc.ts: a test must run the code, not read its source");
    expect(verdict.testSha256).toBe(sha256(onDisk));
    expect(fx.snapshots).toHaveLength(0);
  });
});

describe("judge: a mutant that cannot be planted safely", () => {
  it("is inconclusive, says why, and does not run the test", async () => {
    const source = "const a = b\nx && y && z;\n";
    await writeFile(fx.sourcePath, source);
    git(fx.repo, "commit", "-q", "-am", "source without semicolons");
    const mutant: Mutant = { ...mutantFor("x && y", "x || y", source), mutator: "LogicalOperator" };
    const verdict = await judge(requestFor({ mutant }), optionsFor(passingRunner()));
    expect(verdict.kind).toBe("inconclusive");
    expect(verdict.reason).toContain("cannot be planted safely");
    expect(fx.snapshots).toHaveLength(0);
    expect(await readFile(fx.sourcePath, "utf8")).toBe(source);
  });
});
