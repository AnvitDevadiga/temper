import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Deps, type Io, main } from "../src/cli.js";
import { CrewBusyError, type CrewSummary, type StopReason } from "../src/crew.js";
import type { ExecResult } from "../src/exec.js";
import { Ledger } from "../src/ledger.js";
import type { PublishSummary, PullRecord } from "../src/publish.js";
import type { Check, PreflightReport, ScoutResult } from "../src/scout.js";
import type { Mutant, MutationScore, TestRunner, Verdict, VerdictKind } from "../src/types.js";
import { issueVerdict } from "../src/verdict.js";
import type { Writer } from "../src/writer.js";

const CLI_PATH = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const NOW = "2026-03-04T05:06:07.000Z";
const USAGE_HEAD = "usage: temper <command> [options]";

interface Harness {
  io: Io;
  out: string[];
  err: string[];
}

function harness(): Harness {
  const out: string[] = [];
  const err: string[] = [];
  return { io: { out: (text) => out.push(text), err: (text) => err.push(text) }, out, err };
}

async function run(argv: string[], overrides: Partial<Deps> = {}) {
  const h = harness();
  const code = await main(argv, h.io, overrides);
  return { code, out: h.out.join("\n"), err: h.err.join("\n") };
}

function report(ok: boolean, checks: Check[]): PreflightReport {
  return { ok, checks };
}

function exec(exitCode: number | null, timedOut = false): ExecResult {
  return { exitCode, signal: null, stdout: "", stderr: "", timedOut, durationMs: 1 };
}

function mutant(id: string, line = 1): Mutant {
  return {
    id,
    file: "src/a.ts",
    mutator: "BooleanLiteral",
    replacement: "false",
    start: { line, column: 1 },
    end: { line, column: 5 },
    status: "Survived",
    original: "true",
  };
}

const SCORE: MutationScore = { killed: 3, timeout: 1, survived: 2, noCoverage: 0, valid: 6, score: 66.67 };

function scoutResult(ranked: Mutant[]): ScoutResult {
  return { score: SCORE, ranked, reportPath: "report.json", scoutPath: "scout.json" };
}

function verdictOf(kind: VerdictKind, reason: string): Verdict {
  return issueVerdict({
    kind,
    reason,
    mutantId: "m1",
    mutantFile: "src/a.ts",
    mutantLine: 1,
    mutator: "BooleanLiteral",
    testFile: "test/a.test.ts",
    testSha256: "cd".repeat(32),
    killedBy: [],
    onOriginal: null,
    onMutant: null,
    startedAt: NOW,
    durationMs: 1,
  });
}

const idleRunner: TestRunner = {
  run: async () => {
    throw new Error("runner should not run in these tests");
  },
};

describe("cli", () => {
  let dir: string;
  let configPath: string;
  let stateDir: string;

  const cmd = (name: string, ...args: string[]): string[] => [name, ...args, "--config", configPath];

  function writeScout(mutants: Mutant[]): void {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(join(stateDir, "scout.json"), JSON.stringify({ mutants }));
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "temper-cli-"));
    configPath = join(dir, "temper.config.json");
    stateDir = join(dir, "state");
    writeFileSync(
      configPath,
      JSON.stringify({
        target: {
          repoDir: "repo",
          runner: "jest",
          mutate: ["src/**/*.ts"],
          allowedTestDir: "test",
          testTimeoutMs: 5000,
          env: { CI: "1" },
        },
        stateDir: "state",
      }),
    );
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  describe("help and dispatch", () => {
    it.each([[[]], [["help"]], [["--help"]]])("prints usage and returns 0 for %j", async (argv) => {
      const result = await run(argv);
      expect(result.code).toBe(0);
      expect(result.out).toContain(USAGE_HEAD);
      expect(result.err).toBe("");
    });

    it("rejects an unknown command with exit 64", async () => {
      const result = await run(["nope"]);
      expect(result.code).toBe(64);
      expect(result.err).toContain("unknown command: nope");
      expect(result.err).toContain(USAGE_HEAD);
      expect(result.out).toBe("");
    });

    it("treats inherited object property names as unknown commands", async () => {
      const result = await run(["toString"]);
      expect(result.code).toBe(64);
      expect(result.err).toContain("unknown command: toString");
    });

    it("reports a thrown error as error: <message> with exit 1", async () => {
      const result = await run(["preflight", "--config", join(dir, "missing.json")]);
      expect(result.code).toBe(1);
      expect(result.err).toMatch(/^error: config file not found: /);
    });
  });

  describe("preflight", () => {
    it("prints one padded line per check and returns 0 when ok", async () => {
      const result = await run(cmd("preflight"), {
        preflight: async () => report(true, [{ name: "node", status: "ok", detail: "Node 22.18.0" }]),
      });
      expect(result.code).toBe(0);
      expect(result.out).toBe("ok    node  Node 22.18.0");
    });

    it("returns 1 when a check fails", async () => {
      const result = await run(cmd("preflight"), {
        preflight: async () =>
          report(false, [
            { name: "node", status: "ok", detail: "Node 22.18.0" },
            { name: "test runner", status: "fail", detail: "jest is not installed" },
          ]),
      });
      expect(result.code).toBe(1);
      expect(result.out).toContain("fail  test runner  jest is not installed");
    });

    it("passes the loaded config to the check", async () => {
      let seen: string | undefined;
      await run(cmd("preflight"), {
        preflight: async (config) => {
          seen = config.stateDir;
          return report(true, []);
        },
      });
      expect(seen).toBe(stateDir);
    });
  });

  describe("install-tooling", () => {
    it("returns 0 when the install exits cleanly", async () => {
      const result = await run(cmd("install-tooling"), { installTooling: async () => exec(0) });
      expect(result.code).toBe(0);
      expect(result.out).toBe("install-tooling: exit code 0");
    });

    it("returns 1 when the install exits with a failure code", async () => {
      const result = await run(cmd("install-tooling"), { installTooling: async () => exec(1) });
      expect(result.code).toBe(1);
      expect(result.out).toBe("install-tooling: exit code 1");
    });

    it("returns 1 when the install times out", async () => {
      const result = await run(cmd("install-tooling"), { installTooling: async () => exec(null, true) });
      expect(result.code).toBe(1);
      expect(result.out).toBe("install-tooling: timed out");
    });
  });

  describe("scout", () => {
    it("prints the failing checks and skips scouting when preflight fails", async () => {
      let scouted = false;
      const result = await run(cmd("scout"), {
        preflight: async () =>
          report(false, [
            { name: "node", status: "ok", detail: "Node 22.18.0" },
            { name: "test runner", status: "fail", detail: "jest is not installed" },
          ]),
        runScout: async () => {
          scouted = true;
          return scoutResult([]);
        },
      });
      expect(result.code).toBe(1);
      expect(result.out).toBe("fail  test runner  jest is not installed");
      expect(scouted).toBe(false);
    });

    it("prints the score, the survivor count and the first ten ranked mutants", async () => {
      const ranked = Array.from({ length: 12 }, (_, i) => mutant(`m${i + 1}`, i + 1));
      const result = await run(cmd("scout"), {
        preflight: async () => report(true, []),
        runScout: async () => scoutResult(ranked),
      });
      const lines = result.out.split("\n");
      expect(result.code).toBe(0);
      expect(lines[0]).toBe("mutation score 66.67% (4 of 6 caught)");
      expect(lines[1]).toBe("surviving mutants: 12");
      expect(lines.slice(2)).toHaveLength(10);
      expect(lines[2]).toBe("m1  BooleanLiteral  src/a.ts:1");
      expect(result.out).not.toContain("m11");
    });
  });

  describe("rescore", () => {
    function withTargetPatch(patch: Record<string, unknown>): void {
      const current = JSON.parse(readFileSync(configPath, "utf8"));
      current.target = { ...current.target, ...patch };
      writeFileSync(configPath, JSON.stringify(current));
    }

    it("scouts into the after folder with the configured number of workers", async () => {
      withTargetPatch({ concurrency: 3 });
      const seen: { concurrency: number | null; stateDir: string }[] = [];
      const result = await run(cmd("rescore"), {
        preflight: async () => report(true, []),
        runScout: async (config) => {
          seen.push({ concurrency: config.concurrency, stateDir: config.stateDir });
          return scoutResult([]);
        },
      });
      expect(result.code).toBe(0);
      expect(seen).toEqual([{ concurrency: 3, stateDir: join(stateDir, "after") }]);
    });

    it("leaves the worker count at its default when the config does not set one", async () => {
      const seen: (number | null)[] = [];
      await run(cmd("rescore"), {
        preflight: async () => report(true, []),
        runScout: async (config) => {
          seen.push(config.concurrency);
          return scoutResult([]);
        },
      });
      expect(seen).toEqual([null]);
    });
  });

  describe("judge", () => {
    it("requires --mutant and --test and returns 64 without judging", async () => {
      let judged = false;
      const judge = async (): Promise<Verdict> => {
        judged = true;
        return verdictOf("proven", "x");
      };
      const missingMutant = await run(cmd("judge", "--test", "test/a.test.ts"), { judge });
      const missingTest = await run(cmd("judge", "--mutant", "m1"), { judge });
      expect(missingMutant.code).toBe(64);
      expect(missingMutant.err).toBe("judge requires --mutant <id> and --test <path>");
      expect(missingTest.code).toBe(64);
      expect(missingTest.err).toBe("judge requires --mutant <id> and --test <path>");
      expect(judged).toBe(false);
    });

    it("reports a missing scout.json as an error", async () => {
      const result = await run(cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts"), {
        createJestRunner: () => idleRunner,
      });
      expect(result.code).toBe(1);
      expect(result.err).toMatch(/^error: scout\.json not found at .*run temper scout first$/);
    });

    it("reports an unknown mutant id as an error", async () => {
      writeScout([mutant("m1")]);
      const result = await run(cmd("judge", "--mutant", "m9", "--test", "test/a.test.ts"), {
        createJestRunner: () => idleRunner,
      });
      expect(result.code).toBe(1);
      expect(result.err).toBe("error: unknown mutant id: m9");
    });

    it("recovers, judges with the configured options, and records a proven receipt", async () => {
      writeScout([mutant("m1", 7)]);
      const calls: string[] = [];
      let judgeRequest: unknown;
      let judgeOptions: Record<string, unknown> | undefined;
      const result = await run(cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts"), {
        recover: async (dirPath) => {
          calls.push(`recover ${dirPath}`);
          return [];
        },
        judge: async (request, options) => {
          calls.push("judge");
          judgeRequest = request;
          judgeOptions = { ...options };
          return verdictOf("proven", "passes on the real code and fails on the mutant");
        },
        createJestRunner: () => idleRunner,
      });
      const [receipt] = new Ledger(join(stateDir, "receipts.jsonl")).read();
      expect(result.code).toBe(0);
      expect(calls).toEqual([`recover ${stateDir}`, "judge"]);
      expect(judgeRequest).toEqual({ repoDir: join(dir, "repo"), mutant: mutant("m1", 7), testFile: "test/a.test.ts" });
      expect(judgeOptions).toMatchObject({
        stateDir,
        allowedTestDir: "test",
        env: { CI: "1" },
        timeoutMs: 5000,
        runner: idleRunner,
      });
      expect(result.out).toBe(
        `proven: passes on the real code and fails on the mutant\nreceipt seq 1 hash ${receipt?.hash}`,
      );
      expect(receipt?.runId).toBe("manual");
    });

    it("passes the configured formatter and checks to the Referee", async () => {
      writeScout([mutant("m1", 7)]);
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.target.format = { name: "prettier", command: "prettier", args: ["--write", "{testFile}"], timeoutMs: 9000 };
      config.target.checks = [{ name: "types", command: "tsc", args: ["--noEmit", "{testFile}"] }];
      writeFileSync(configPath, JSON.stringify(config));
      let judgeOptions: Record<string, unknown> | undefined;
      const result = await run(cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts"), {
        recover: async () => [],
        judge: async (_request, options) => {
          judgeOptions = { ...options };
          return verdictOf("proven", "passes on the real code and fails on the mutant");
        },
        createJestRunner: () => idleRunner,
      });
      expect(result.code).toBe(0);
      expect(judgeOptions).toMatchObject({
        format: { name: "prettier", command: "prettier", args: ["--write", "{testFile}"], timeoutMs: 9000 },
        checks: [{ name: "types", command: "tsc", args: ["--noEmit", "{testFile}"], timeoutMs: null }],
      });
    });

    it("gives the Referee no formatter and no checks when the config has none", async () => {
      writeScout([mutant("m1", 7)]);
      let judgeOptions: Record<string, unknown> | undefined;
      const result = await run(cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts"), {
        recover: async () => [],
        judge: async (_request, options) => {
          judgeOptions = { ...options };
          return verdictOf("proven", "passes on the real code and fails on the mutant");
        },
        createJestRunner: () => idleRunner,
      });
      expect(result.code).toBe(0);
      expect(judgeOptions?.format).toBeNull();
      expect(judgeOptions?.checks).toEqual([]);
    });

    it("returns 2 for a verdict that does not prove the mutant and honours --ledger and --run-id", async () => {
      writeScout([mutant("m1")]);
      const customLedger = join(dir, "custom.jsonl");
      const result = await run(
        cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts", "--ledger", customLedger, "--run-id", "ci-7"),
        {
          judge: async () => verdictOf("not_killing", "passes on the real code and on the mutant"),
          createJestRunner: () => idleRunner,
        },
      );
      const [receipt] = new Ledger(customLedger).read();
      expect(result.code).toBe(2);
      expect(result.out).toContain("not_killing: passes on the real code and on the mutant");
      expect(receipt?.runId).toBe("ci-7");
      expect(existsSync(join(stateDir, "receipts.jsonl"))).toBe(false);
    });

    it("reports an error thrown by the judge", async () => {
      writeScout([mutant("m1")]);
      const result = await run(cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts"), {
        judge: async () => {
          throw new Error("runner crashed");
        },
        createJestRunner: () => idleRunner,
      });
      expect(result.code).toBe(1);
      expect(result.err).toBe("error: runner crashed");
    });
  });

  describe("recover", () => {
    it("reports nothing to recover when no journal exists", async () => {
      const result = await run(cmd("recover"), { recover: async () => [] });
      expect(result.code).toBe(0);
      expect(result.out).toBe("nothing to recover");
    });

    it("prints each restored file", async () => {
      const result = await run(cmd("recover"), { recover: async () => ["src/a.ts", "src/b.ts"] });
      expect(result.code).toBe(0);
      expect(result.out).toBe("restored src/a.ts\nrestored src/b.ts");
    });
  });

  describe("verify", () => {
    function seedLedger(path: string): { first: string; last: string } {
      const ledger = new Ledger(path);
      const first = ledger.append(verdictOf("proven", "original"), "run-a", new Date(NOW));
      const second = ledger.append(verdictOf("not_killing", "second"), "run-a", new Date(NOW));
      return { first: first.hash, last: second.hash };
    }

    it("reports an intact ledger as ok with its count and head hash", async () => {
      const { last } = seedLedger(join(stateDir, "receipts.jsonl"));
      const result = await run(cmd("verify"));
      expect(result.code).toBe(0);
      expect(result.out).toBe(`ok\nreceipts 2\nhead ${last}`);
    });

    it("needs no config when --ledger is given", async () => {
      const path = join(dir, "given.jsonl");
      const { last } = seedLedger(path);
      const result = await run(["verify", "--ledger", path]);
      expect(result.code).toBe(0);
      expect(result.out).toContain(`head ${last}`);
    });

    it("reports a tampered receipt with its position and returns 1", async () => {
      const path = join(stateDir, "receipts.jsonl");
      const { last } = seedLedger(path);
      const original = readFileSync(path, "utf8");
      expect(original).toContain('"reason":"original"');
      writeFileSync(path, original.replace('"reason":"original"', '"reason":"forged"'));
      const result = await run(cmd("verify"));
      expect(result.code).toBe(1);
      expect(result.out).toBe(`broken at receipt 1\nreceipts 2\nhead ${last}`);
    });

    it("reports an empty ledger as ok with no head", async () => {
      const result = await run(cmd("verify"));
      expect(result.code).toBe(0);
      expect(result.out).toBe("ok\nreceipts 0\nhead none");
    });

    it("reports a missing config as an error", async () => {
      const result = await run(["verify", "--config", join(dir, "missing.json")]);
      expect(result.code).toBe(1);
      expect(result.err).toMatch(/^error: config file not found/);
    });
  });

  describe("run", () => {
    const RUN_ID_PATTERN = /^run-\d{8}-\d{6}$/;

    function summaryOf(stopReason: StopReason, runId: string): CrewSummary {
      return {
        runId,
        stopReason,
        outcomes: [],
        counts: { proven: 2, gaveUp: 1, errored: 0, remaining: 4 },
        tokens: { input: 100, output: 20 },
        replayedSteps: 3,
        freshSteps: 5,
        startedAt: NOW,
        endedAt: NOW,
      };
    }

    function runDeps(overrides: Partial<Deps> = {}): Partial<Deps> {
      return {
        preflight: async () => report(true, []),
        writerPreflight: async () => [],
        createWriter: () => ({}) as Writer,
        createJestRunner: () => idleRunner,
        runCrew: async (options) => summaryOf("finished", options.runId),
        ...overrides,
      };
    }

    it.each([
      ["--hours=abc", "--hours must be a positive number"],
      ["--hours=0", "--hours must be a positive number"],
      ["--max-mutants=-1", "--max-mutants must be a positive number"],
      ["--max-mutants=2.5", "--max-mutants must be an integer"],
    ])("rejects %s with exit 64 before the crew starts", async (flag, message) => {
      writeScout([mutant("m1")]);
      let started = false;
      const result = await run(
        cmd("run", flag),
        runDeps({
          runCrew: async (options) => {
            started = true;
            return summaryOf("finished", options.runId);
          },
        }),
      );
      expect(result.code).toBe(64);
      expect(result.err).toBe(message);
      expect(started).toBe(false);
    });

    it("runs the Scout first when scout.json is missing, then the crew", async () => {
      const order: string[] = [];
      const result = await run(
        cmd("run"),
        runDeps({
          runScout: async () => {
            order.push("scout");
            writeScout([mutant("m1")]);
            return scoutResult([mutant("m1")]);
          },
          runCrew: async (options) => {
            order.push("crew");
            return summaryOf("finished", options.runId);
          },
        }),
      );
      expect(result.code).toBe(0);
      expect(order).toEqual(["scout", "crew"]);
      expect(result.out).toContain("scout.json not found; running the Scout first");
      expect(result.out).toContain("mutation score 66.67% (4 of 6 caught)");
    });

    it("does not start the crew when the Scout preflight fails", async () => {
      let started = false;
      const result = await run(
        cmd("run"),
        runDeps({
          preflight: async () => report(false, [{ name: "stryker", status: "fail", detail: "not installed" }]),
          runCrew: async (options) => {
            started = true;
            return summaryOf("finished", options.runId);
          },
        }),
      );
      expect(result.code).toBe(1);
      expect(result.out).toContain("fail  stryker  not installed");
      expect(started).toBe(false);
    });

    it("does not run the Scout when scout.json already exists", async () => {
      writeScout([mutant("m1")]);
      let scouted = false;
      const result = await run(
        cmd("run"),
        runDeps({
          runScout: async () => {
            scouted = true;
            return scoutResult([]);
          },
        }),
      );
      expect(result.code).toBe(0);
      expect(scouted).toBe(false);
    });

    it("resumes the stored run id, replaces it with --new, and recreates an unreadable one", async () => {
      writeScout([mutant("m1")]);
      const runFile = join(stateDir, "run.json");
      writeFileSync(runFile, JSON.stringify({ runId: "run-old", startedAt: NOW }));
      const seen: string[] = [];
      const deps = runDeps({
        runCrew: async (options) => {
          seen.push(options.runId);
          return summaryOf("finished", options.runId);
        },
      });
      await run(cmd("run"), deps);
      expect(seen).toEqual(["run-old"]);

      await run(cmd("run", "--new"), deps);
      expect(seen[1]).toMatch(RUN_ID_PATTERN);
      expect(seen[1]).not.toBe("run-old");
      expect(JSON.parse(readFileSync(runFile, "utf8"))).toMatchObject({ runId: seen[1] });

      writeFileSync(runFile, "{not json");
      await run(cmd("run"), deps);
      expect(seen[2]).toMatch(RUN_ID_PATTERN);
      expect(JSON.parse(readFileSync(runFile, "utf8"))).toMatchObject({ runId: seen[2] });
    });

    it("prints failing checks and does not start the crew when preflight fails", async () => {
      writeScout([mutant("m1")]);
      let started = false;
      const result = await run(
        cmd("run"),
        runDeps({
          preflight: async () =>
            report(false, [{ name: "test runner", status: "fail", detail: "jest is not installed" }]),
          runCrew: async (options) => {
            started = true;
            return summaryOf("finished", options.runId);
          },
        }),
      );
      expect(result.code).toBe(1);
      expect(result.out).toBe("fail  test runner  jest is not installed");
      expect(started).toBe(false);
    });

    it("fails the writer preflight check the same way", async () => {
      writeScout([mutant("m1")]);
      const result = await run(
        cmd("run"),
        runDeps({
          writerPreflight: async () => [{ name: "writer", status: "fail", detail: "tirion not found" }],
        }),
      );
      expect(result.code).toBe(1);
      expect(result.out).toBe("fail  writer  tirion not found");
    });

    it.each([
      ["finished", 0],
      ["max_mutants", 0],
      ["deadline", 0],
      ["provider_unavailable", 1],
      ["too_many_errors", 1],
      ["aborted", 130],
    ] as const)("exits %s with code %i", async (stopReason, code) => {
      writeScout([mutant("m1")]);
      const result = await run(
        cmd("run"),
        runDeps({ runCrew: async (options) => summaryOf(stopReason, options.runId) }),
      );
      expect(result.code).toBe(code);
      expect(result.out).toContain(`stop reason: ${stopReason}`);
    });

    it("prints the message of a busy crew and returns 1", async () => {
      writeScout([mutant("m1")]);
      const result = await run(
        cmd("run"),
        runDeps({
          runCrew: async () => {
            throw new CrewBusyError("crew run pid 4 holds the lock");
          },
        }),
      );
      expect(result.code).toBe(1);
      expect(result.err).toBe("crew run pid 4 holds the lock");
    });

    it("reports another crew error as an error with exit 1", async () => {
      writeScout([mutant("m1")]);
      const result = await run(
        cmd("run"),
        runDeps({
          runCrew: async () => {
            throw new Error("disk full");
          },
        }),
      );
      expect(result.code).toBe(1);
      expect(result.err).toBe("error: disk full");
    });

    it("applies --hours and --max-mutants over the config", async () => {
      writeScout([mutant("m1")]);
      let crew: unknown;
      await run(
        cmd("run", "--hours=2.5", "--max-mutants=5"),
        runDeps({
          runCrew: async (options) => {
            crew = options.config.crew;
            return summaryOf("finished", options.runId);
          },
        }),
      );
      expect(crew).toMatchObject({ maxHours: 2.5, maxMutants: 5 });
    });

    it("prints the summary, the ledger state and the run log path", async () => {
      writeScout([mutant("m1")]);
      let receiptHash = "";
      const result = await run(
        cmd("run"),
        runDeps({
          runCrew: async (options) => {
            receiptHash = options.ledger.append(verdictOf("proven", "x"), options.runId, new Date(NOW)).hash;
            return summaryOf("max_mutants", options.runId);
          },
        }),
      );
      const record = JSON.parse(readFileSync(join(stateDir, "run.json"), "utf8")) as { runId: string };
      expect(result.code).toBe(0);
      expect(result.out).toBe(
        [
          "stop reason: max_mutants",
          "proven: 2",
          "gave up: 1",
          "errored: 0",
          "remaining: 4",
          "tokens in 100 out 20",
          "steps replayed 3 fresh 5",
          "ledger length 1",
          `ledger head ${receiptHash}`,
          "ledger verify ok",
          `run log: ${join(dir, "runs", `${record.runId}.log`)}`,
        ].join("\n"),
      );
    });

    it("aborts the crew on the first signal and exits with 130 on the second", async () => {
      writeScout([mutant("m1")]);
      const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
      const listeners = process.listenerCount("SIGINT");
      let abortedAfterFirst = false;
      try {
        const result = await run(
          cmd("run"),
          runDeps({
            runCrew: async (options) => {
              process.emit("SIGINT");
              abortedAfterFirst = options.signal?.aborted === true;
              process.emit("SIGINT");
              return summaryOf("aborted", options.runId);
            },
          }),
        );
        expect(abortedAfterFirst).toBe(true);
        expect(exit).toHaveBeenCalledWith(130);
        expect(result.code).toBe(130);
      } finally {
        exit.mockRestore();
      }
      expect(process.listenerCount("SIGINT")).toBe(listeners);
    });
  });

  describe("publish", () => {
    function publishSummary(overrides: Partial<PublishSummary> = {}): PublishSummary {
      return { records: [], merged: 0, blocked: 0, errored: 0, skipped: 0, stopReason: "finished", ...overrides };
    }

    function pullRecord(overrides: Partial<PullRecord> = {}): PullRecord {
      return {
        mutantId: "m1",
        testFile: "test/a.test.ts",
        branch: "temper/m1",
        prNumber: 7,
        url: "https://github.com/o/r/pull/7",
        state: "merged",
        detail: "checks passed",
        receiptSeq: 1,
        ...overrides,
      };
    }

    function withPublish(): void {
      const raw = JSON.parse(readFileSync(configPath, "utf8")) as Record<string, unknown>;
      writeFileSync(configPath, JSON.stringify({ ...raw, publish: { repo: "owner/repo" } }));
    }

    function writeRun(runId: string): void {
      mkdirSync(stateDir, { recursive: true });
      writeFileSync(join(stateDir, "run.json"), JSON.stringify({ runId, startedAt: NOW }));
    }

    function publishDeps(overrides: Partial<Deps> = {}): Partial<Deps> {
      return { runPublish: async () => publishSummary(), ...overrides };
    }

    it("needs a publish section in the config", async () => {
      writeRun("run-1");
      const result = await run(cmd("publish"), publishDeps());
      expect(result.code).toBe(1);
      expect(result.err).toContain("error: add a publish section to the config");
    });

    it("needs a run before publishing and does not create one", async () => {
      withPublish();
      const result = await run(cmd("publish"), publishDeps());
      expect(result.code).toBe(1);
      expect(result.err).toContain("error: no run yet; run temper run first");
      expect(existsSync(join(stateDir, "run.json"))).toBe(false);
    });

    it.each([
      ["--max-prs=0", "--max-prs must be a positive number"],
      ["--max-prs=abc", "--max-prs must be a positive number"],
      ["--max-prs=2.5", "--max-prs must be an integer"],
    ])("rejects %s with exit 64 before publishing", async (flag, message) => {
      withPublish();
      writeRun("run-1");
      let called = false;
      const result = await run(
        cmd("publish", flag),
        publishDeps({
          runPublish: async () => {
            called = true;
            return publishSummary();
          },
        }),
      );
      expect(result.code).toBe(64);
      expect(result.err).toContain(message);
      expect(called).toBe(false);
    });

    it("prints the stop reason, the counts and one line per pull request", async () => {
      withPublish();
      writeRun("run-1");
      const result = await run(
        cmd("publish"),
        publishDeps({
          runPublish: async () =>
            publishSummary({
              merged: 1,
              errored: 1,
              skipped: 2,
              records: [
                pullRecord(),
                pullRecord({ mutantId: "m2", state: "error", prNumber: null, url: null, detail: "boom" }),
              ],
            }),
        }),
      );
      expect(result.code).toBe(1);
      expect(result.out).toBe(
        [
          "stop reason: finished",
          "merged: 1",
          "blocked: 0",
          "errored: 1",
          "skipped: 2",
          "mutant m1: merged https://github.com/o/r/pull/7 - checks passed",
          "mutant m2: error no pull request - boom",
        ].join("\n"),
      );
    });

    it.each<[Partial<PublishSummary>, number]>([
      [{ stopReason: "finished", errored: 0 }, 0],
      [{ stopReason: "max_pulls", errored: 0 }, 0],
      [{ stopReason: "finished", errored: 2 }, 1],
      [{ stopReason: "aborted", errored: 0 }, 130],
    ])("exits with %j as code %i", async (overrides, code) => {
      withPublish();
      writeRun("run-1");
      const result = await run(cmd("publish"), publishDeps({ runPublish: async () => publishSummary(overrides) }));
      expect(result.code).toBe(code);
    });

    it("passes --max-prs as maxPulls and writes to the run log", async () => {
      withPublish();
      writeRun("run-7");
      const seen: { maxPulls?: number; runId?: string } = {};
      const result = await run(
        cmd("publish", "--max-prs", "3"),
        publishDeps({
          runPublish: async (options) => {
            seen.maxPulls = options.maxPulls;
            seen.runId = options.runId;
            options.log.line("publish", "opened one pull request");
            return publishSummary();
          },
        }),
      );
      expect(result.code).toBe(0);
      expect(seen).toEqual({ maxPulls: 3, runId: "run-7" });
      expect(readFileSync(join(dir, "runs", "run-7.log"), "utf8")).toContain("opened one pull request");
    });

    it("leaves maxPulls unset without --max-prs", async () => {
      withPublish();
      writeRun("run-1");
      let maxPulls: number | undefined = 99;
      await run(
        cmd("publish"),
        publishDeps({
          runPublish: async (options) => {
            maxPulls = options.maxPulls;
            return publishSummary();
          },
        }),
      );
      expect(maxPulls).toBeUndefined();
    });

    it("passes --retry-blocked as retryBlocked true", async () => {
      withPublish();
      writeRun("run-1");
      let retryBlocked: boolean | undefined;
      const result = await run(
        cmd("publish", "--retry-blocked"),
        publishDeps({
          runPublish: async (options) => {
            retryBlocked = options.retryBlocked;
            return publishSummary();
          },
        }),
      );
      expect(result.code).toBe(0);
      expect(retryBlocked).toBe(true);
    });

    it("leaves retryBlocked false without --retry-blocked", async () => {
      withPublish();
      writeRun("run-1");
      let retryBlocked: boolean | undefined = true;
      await run(
        cmd("publish"),
        publishDeps({
          runPublish: async (options) => {
            retryBlocked = options.retryBlocked;
            return publishSummary();
          },
        }),
      );
      expect(retryBlocked).toBeFalsy();
    });

    it("reports a thrown publisher error with exit 1", async () => {
      withPublish();
      writeRun("run-1");
      const result = await run(
        cmd("publish"),
        publishDeps({
          runPublish: async () => {
            throw new Error("origin is not github.com");
          },
        }),
      );
      expect(result.code).toBe(1);
      expect(result.err).toBe("error: origin is not github.com");
    });
  });

  describe("status", () => {
    it("reports no run, no crew and an empty ledger when nothing exists", async () => {
      const result = await run(cmd("status"));
      expect(result.code).toBe(0);
      expect(result.out).toBe(
        [
          "run: no run yet",
          "crew: not running",
          "last crew: no summary",
          "survivors: no scout.json",
          "ledger length 0",
          "ledger head none",
          "ledger verify ok",
        ].join("\n"),
      );
    });

    it("reports the run, a live crew lock, the last counts, survivors, ledger and log tail", async () => {
      writeScout([mutant("m1"), mutant("m2")]);
      writeFileSync(join(stateDir, "run.json"), JSON.stringify({ runId: "run-7", startedAt: NOW }));
      writeFileSync(join(stateDir, "crew.lock"), String(process.pid));
      writeFileSync(
        join(stateDir, "crew-summary.json"),
        JSON.stringify({ counts: { proven: 2, gaveUp: 1, errored: 0, remaining: 4 } }),
      );
      const { hash } = new Ledger(join(stateDir, "receipts.jsonl")).append(
        verdictOf("proven", "x"),
        "run-7",
        new Date(NOW),
      );
      mkdirSync(join(dir, "runs"), { recursive: true });
      const log = Array.from({ length: 7 }, (_, i) => `line ${i + 1}`);
      writeFileSync(join(dir, "runs", "run-7.log"), `${log.join("\n")}\n`);
      const result = await run(cmd("status"));
      expect(result.code).toBe(0);
      expect(result.out).toBe(
        [
          `run: run-7 started ${NOW}`,
          `crew: running, pid ${process.pid}`,
          "last crew: proven 2, gave up 1, errored 0, remaining 4",
          "survivors: 2",
          "ledger length 1",
          `ledger head ${hash}`,
          "ledger verify ok",
          "line 3",
          "line 4",
          "line 5",
          "line 6",
          "line 7",
        ].join("\n"),
      );
    });

    it("reports a stale crew lock as not running", async () => {
      writeScout([]);
      writeFileSync(join(stateDir, "crew.lock"), "999999");
      const result = await run(cmd("status"));
      expect(result.code).toBe(0);
      expect(result.out).toContain("crew: not running (stale lock from pid 999999)");
      expect(result.out).toContain("survivors: 0");
    });
  });

  describe("module loading", () => {
    it("has no side effects when imported", async () => {
      vi.resetModules();
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      const before = process.exitCode;
      try {
        await import("../src/cli.js");
        expect(log).not.toHaveBeenCalled();
        expect(process.exitCode).toBe(before);
      } finally {
        log.mockRestore();
      }
    });

    it("runs main with the process arguments when executed directly", async () => {
      const argv = process.argv;
      const before = process.exitCode;
      process.argv = [argv[0] as string, CLI_PATH, "help"];
      vi.resetModules();
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      try {
        await import("../src/cli.js");
        await vi.waitFor(() => expect(process.exitCode).toBe(0));
        expect(log).toHaveBeenCalledWith(expect.stringContaining(USAGE_HEAD));
      } finally {
        process.argv = argv;
        process.exitCode = before;
        log.mockRestore();
      }
    });
  });
});
