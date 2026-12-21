import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createJestRunner } from "../src/runner-jest.js";
import type { RunRequest } from "../src/types.js";

const FAKE_JEST = `
import { writeFileSync } from "node:fs";
const args = process.argv.slice(2);
writeFileSync(process.env.FAKE_ARGV_FILE, JSON.stringify(args));
const out = args.find((a) => a.startsWith("--outputFile=")).slice("--outputFile=".length);
const mode = process.env.FAKE_MODE;
if (mode === "ok") writeFileSync(out, process.env.FAKE_PAYLOAD);
if (mode === "sleep") setInterval(() => {}, 1000);
else process.exit(Number(process.env.FAKE_EXIT ?? 0));
`;

let dir: string;
let script: string;
let argvFile: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "temper-runner-jest-"));
  script = join(dir, "fake-jest.mjs");
  argvFile = join(dir, "argv.json");
  await writeFile(script, FAKE_JEST);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function request(env: Record<string, string>, timeoutMs = 10_000): RunRequest {
  return { cwd: dir, testFile: "test/a.test.ts", env: { FAKE_ARGV_FILE: argvFile, ...env }, timeoutMs };
}

function fakeRunner() {
  return createJestRunner({ command: process.execPath, args: [script] });
}

const PAYLOAD = {
  numPassedTests: 2,
  numFailedTests: 1,
  numTotalTests: 4,
  testResults: [
    {
      assertionResults: [
        { fullName: "adds numbers", status: "passed" },
        { fullName: "subtracts numbers", status: "failed" },
        { fullName: "skipped one", status: "pending" },
      ],
    },
    { assertionResults: [{ fullName: "second file passes", status: "passed" }, { status: "passed" }] },
    { assertionResults: "nonsense" },
    "nonsense",
  ],
};

describe("createJestRunner", () => {
  it("parses the jest result file into a RunResult", async () => {
    const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: JSON.stringify(PAYLOAD), FAKE_EXIT: "1" }));
    expect(result).toMatchObject({
      exitCode: 1,
      timedOut: false,
      passed: 2,
      failed: 1,
      total: 4,
      passedNames: ["adds numbers", "second file passes"],
      failedNames: ["subtracts numbers"],
    });
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("passes the jest arguments and removes its temporary directory", async () => {
    await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: JSON.stringify(PAYLOAD) }));
    const args = JSON.parse(await readFile(argvFile, "utf8")) as string[];
    expect(args.slice(0, 4)).toEqual(["--runTestsByPath", "test/a.test.ts", "--json", expect.stringMatching(/^--outputFile=.*result\.json$/)]);
    expect(args[4]).toBe("--silent");
    const outputFile = (args[3] as string).slice("--outputFile=".length);
    expect(existsSync(dirname(outputFile))).toBe(false);
  });

  it("reports zero counts when the result file is missing", async () => {
    const result = await fakeRunner().run(request({ FAKE_MODE: "missing", FAKE_EXIT: "2" }));
    expect(result).toMatchObject({ exitCode: 2, timedOut: false, passed: 0, failed: 0, total: 0, passedNames: [], failedNames: [] });
  });

  it("reports zero counts when the result file is not JSON", async () => {
    const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: "{not json" }));
    expect(result).toMatchObject({ exitCode: 0, passed: 0, failed: 0, total: 0, passedNames: [], failedNames: [] });
  });

  it.each([["[]"], ['"text"'], ['{"numPassedTests":1}'], ['{"numPassedTests":"1","numFailedTests":0,"numTotalTests":1}']])(
    "reports zero counts for the unexpected result shape %s",
    async (payload) => {
      const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: payload }));
      expect(result).toMatchObject({ passed: 0, failed: 0, total: 0, passedNames: [], failedNames: [] });
    },
  );

  it("tolerates a report without per-test results", async () => {
    const payload = JSON.stringify({ numPassedTests: 1, numFailedTests: 0, numTotalTests: 1 });
    const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: payload }));
    expect(result).toMatchObject({ passed: 1, total: 1, passedNames: [], failedNames: [] });
  });

  describe("compileError", () => {
    const ESC = String.fromCharCode(27);
    const TS_MESSAGE =
      "  ● Test suite failed to run\n\n    " +
      `${ESC}[96msrc/a.ts${ESC}[0m:${ESC}[93m37${ESC}[0m:${ESC}[93m64${ESC}[0m - ${ESC}[91merror${ESC}[0m${ESC}[90m TS2345: ${ESC}[0m` +
      "Argument of type 'X' is not assignable to parameter of type 'Y'.";

    function failedSuite(message: string): string {
      return JSON.stringify({
        numTotalTests: 0,
        numPassedTests: 0,
        numFailedTests: 0,
        numFailedTestSuites: 1,
        success: false,
        testResults: [{ status: "failed", assertionResults: [], message }],
      });
    }

    it("is true when the suite failed on a TypeScript error", async () => {
      const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: failedSuite(TS_MESSAGE), FAKE_EXIT: "1" }));
      expect(result).toMatchObject({ total: 0, compileError: true });
    });

    it("is false when the suite failed for another reason", async () => {
      const payload = failedSuite("  ● Test suite failed to run\n\n    Cannot find module './x'");
      const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: payload, FAKE_EXIT: "1" }));
      expect(result.compileError).toBe(false);
    });

    it("is false for a normal passing result", async () => {
      const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: JSON.stringify(PAYLOAD) }));
      expect(result.compileError).toBe(false);
    });

    it("is false when tests ran even if a message mentions a TypeScript error", async () => {
      const payload = JSON.stringify({ ...PAYLOAD, testResults: [{ status: "failed", message: TS_MESSAGE }] });
      const result = await fakeRunner().run(request({ FAKE_MODE: "ok", FAKE_PAYLOAD: payload }));
      expect(result.compileError).toBe(false);
    });

    it("is false when the result file is missing", async () => {
      const result = await fakeRunner().run(request({ FAKE_MODE: "missing", FAKE_EXIT: "2" }));
      expect(result.compileError).toBe(false);
    });
  });

  it("reports a timeout", async () => {
    const result = await fakeRunner().run(request({ FAKE_MODE: "sleep" }, 1500));
    expect(result).toMatchObject({ exitCode: null, timedOut: true, total: 0 });
  });

  it("reports a spawn failure as an empty result", async () => {
    const runner = createJestRunner({ command: "temper-no-such-command" });
    const result = await runner.run(request({}));
    expect(result).toMatchObject({ exitCode: null, timedOut: false, total: 0 });
  });
});
