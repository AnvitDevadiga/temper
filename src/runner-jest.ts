import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCommand } from "./exec.js";
import type { RunRequest, RunResult, TestRunner } from "./types.js";

type Counts = Pick<RunResult, "passed" | "failed" | "total" | "passedNames" | "failedNames">;

function noCounts(): Counts {
  return { passed: 0, failed: 0, total: 0, passedNames: [], failedNames: [] };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertionNames(report: Record<string, unknown>, status: string): string[] {
  const files = Array.isArray(report["testResults"]) ? report["testResults"] : [];
  const assertions = files.flatMap((file) =>
    isRecord(file) && Array.isArray(file["assertionResults"]) ? file["assertionResults"] : [],
  );
  return assertions.flatMap((a) =>
    isRecord(a) && a["status"] === status && typeof a["fullName"] === "string" ? [a["fullName"]] : [],
  );
}

function countsFrom(report: unknown): Counts {
  if (!isRecord(report)) return noCounts();
  const { numPassedTests, numFailedTests, numTotalTests } = report;
  if (typeof numPassedTests !== "number" || typeof numFailedTests !== "number" || typeof numTotalTests !== "number") {
    return noCounts();
  }
  return {
    passed: numPassedTests,
    failed: numFailedTests,
    total: numTotalTests,
    passedNames: assertionNames(report, "passed"),
    failedNames: assertionNames(report, "failed"),
  };
}

const COLOUR_CODES = /\u001b\[[0-9;]*m/g;
const TYPESCRIPT_ERROR = /\berror TS\d+:/;

function isTypeScriptFailure(file: unknown): boolean {
  if (!isRecord(file) || file["status"] !== "failed" || typeof file["message"] !== "string") return false;
  return TYPESCRIPT_ERROR.test(file["message"].replace(COLOUR_CODES, ""));
}

function compileErrorFrom(report: unknown): boolean {
  if (!isRecord(report) || report["numTotalTests"] !== 0) return false;
  const files = Array.isArray(report["testResults"]) ? report["testResults"] : [];
  return files.some(isTypeScriptFailure);
}

interface Report {
  counts: Counts;
  compileError: boolean;
}

async function readReport(outputFile: string): Promise<Report> {
  try {
    const report: unknown = JSON.parse(await readFile(outputFile, "utf8"));
    return { counts: countsFrom(report), compileError: compileErrorFrom(report) };
  } catch {
    return { counts: noCounts(), compileError: false };
  }
}

export function createJestRunner(options: { command?: string; args?: string[] } = {}): TestRunner {
  const command = options.command ?? "npx";
  const args = options.args ?? ["jest"];
  return {
    async run(request: RunRequest): Promise<RunResult> {
      const dir = await mkdtemp(join(tmpdir(), "temper-jest-"));
      try {
        const outputFile = join(dir, "result.json");
        const exec = await runCommand({
          command,
          args: [...args, "--runTestsByPath", request.testFile, "--json", `--outputFile=${outputFile}`, "--silent"],
          cwd: request.cwd,
          env: request.env,
          timeoutMs: request.timeoutMs,
        });
        const { counts, compileError } = await readReport(outputFile);
        return { exitCode: exec.exitCode, timedOut: exec.timedOut, ...counts, compileError, durationMs: exec.durationMs };
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}
