import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Deps, type Io, main } from "../src/cli.js";
import type { ExecResult } from "../src/exec.js";
import { Ledger } from "../src/ledger.js";
import type { Check, PreflightReport, ScoutResult } from "../src/scout.js";
import type { Mutant, MutationScore, TestRunner, Verdict, VerdictKind } from "../src/types.js";
import { issueVerdict } from "../src/verdict.js";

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
