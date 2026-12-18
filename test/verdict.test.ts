import { describe, expect, it } from "vitest";
import type { VerdictFields } from "../src/types.js";
import { issueVerdict } from "../src/verdict.js";

function fields(): VerdictFields {
  return {
    kind: "proven",
    reason: "fails on mutant",
    mutantId: "7",
    mutantFile: "src/a.ts",
    mutantLine: 3,
    mutator: "EqualityOperator",
    testFile: "test/a.test.ts",
    testSha256: "ab".repeat(32),
    killedBy: ["a works"],
    onOriginal: { passed: 1, failed: 0, total: 1, timedOut: false, durationMs: 5 },
    onMutant: null,
    startedAt: "2026-01-01T00:00:00.000Z",
    durationMs: 10,
  };
}

describe("issueVerdict", () => {
  it("returns a frozen copy with the same content", () => {
    const input = fields();
    const verdict = issueVerdict(input);
    expect(verdict).toEqual(input);
    expect(verdict).not.toBe(input);
    expect(Object.isFrozen(verdict)).toBe(true);
  });

  it("does not leak later changes to the input arrays or summaries", () => {
    const input = fields();
    const verdict = issueVerdict(input);
    input.killedBy.push("other");
    input.onOriginal!.passed = 99;
    expect(verdict.killedBy).toEqual(["a works"]);
    expect(verdict.onOriginal?.passed).toBe(1);
  });

  it("copies a present mutant summary and keeps null summaries null", () => {
    const input = { ...fields(), onMutant: { passed: 0, failed: 1, total: 1, timedOut: false, durationMs: 2 } };
    const verdict = issueVerdict(input);
    expect(verdict.onMutant).toEqual(input.onMutant);
    expect(verdict.onMutant).not.toBe(input.onMutant);
    expect(issueVerdict({ ...fields(), onOriginal: null }).onOriginal).toBeNull();
  });
});
