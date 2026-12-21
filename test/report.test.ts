import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { TemperConfig } from "../src/config.js";
import type { CrewSummary, MutantOutcome } from "../src/crew.js";
import { Ledger } from "../src/ledger.js";
import type { PullRecord } from "../src/publish.js";
import { type ReportInput, buildReport, loadReportInput, resultSection } from "../src/report.js";
import type { MutationScore, Receipt, VerdictKind } from "../src/types.js";
import { DOES_NOT_COMPILE, issueVerdict } from "../src/verdict.js";

const NOW = "2026-03-04T05:06:07.000Z";
const START = "2026-03-04T00:00:00.000Z";
const END = "2026-03-04T02:00:00.000Z";
const CLEAN = "Nothing in the log or ledger shows a problem.";
const NO_SUMMARY = "No crew summary was written, so this is not known.";
const SCORE: MutationScore = { killed: 3, timeout: 1, survived: 2, noCoverage: 0, valid: 6, score: 66.67 };
const AFTER: MutationScore = { killed: 5, timeout: 0, survived: 1, noCoverage: 0, valid: 6, score: 83.33 };

function outcome(overrides: Partial<MutantOutcome> = {}): MutantOutcome {
  return {
    mutantId: "m1",
    file: "src/a.ts",
    line: 4,
    mutator: "BooleanLiteral",
    state: "proven",
    attempts: 1,
    reason: "passes on the real code and fails on the mutant",
    testFile: "test/a.test.ts",
    verdictKind: null,
    ...overrides,
  };
}

function summary(overrides: Partial<CrewSummary> = {}): CrewSummary {
  return {
    runId: "run-1",
    stopReason: "finished",
    outcomes: [],
    counts: { proven: 0, gaveUp: 0, errored: 0, remaining: 0 },
    tokens: { input: 10, output: 5 },
    replayedSteps: 2,
    freshSteps: 3,
    startedAt: START,
    endedAt: END,
    ...overrides,
  };
}

function input(overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    runId: "run-1",
    before: SCORE,
    after: null,
    afterSurvivorIds: null,
    summary: summary(),
    pulls: null,
    receipts: [],
    ledger: { ok: true, count: 0 },
    logLines: [],
    generatedAt: NOW,
    ...overrides,
  };
}

function verdictOf(kind: VerdictKind) {
  return issueVerdict({
    kind,
    reason: "test reason",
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

function receiptOf(kind: VerdictKind, hash = "ab".repeat(32)): Receipt {
  return { seq: 1, ts: NOW, runId: "run-1", verdict: verdictOf(kind), prevHash: "0".repeat(64), hash };
}

function logLine(time: string, role: string, message: string): string {
  return `${time} ${role.padEnd(8)} ${message}`;
}

describe("buildReport", () => {
  it("writes a full run with the before and after scores", () => {
    const markdown = buildReport(
      input({ after: AFTER, afterSurvivorIds: [], summary: summary({ counts: { proven: 1, gaveUp: 0, errored: 0, remaining: 0 }, outcomes: [outcome()] }) }),
    );
    expect(markdown).toContain("# Temper morning report");
    expect(markdown).toContain("Run id: run-1.");
    expect(markdown).toContain("Duration: 2 h 0 min.");
    expect(markdown).toContain("Mutation score before: 66.67% (4 of 6 caught).");
    expect(markdown).toContain("Mutation score after: 83.33% (5 of 6 caught), measured by a fresh Stryker run.");
    expect(markdown).toContain("Stop reason: the crew finished the mutants it chose to try.");
    expect(markdown).toContain("Confirmed by the re-run: 1 of 1 proven mutant.");
    expect(markdown).toContain("| m1 | src/a.ts:4 | BooleanLiteral | 1 | test/a.test.ts |");
    expect(markdown).toContain("verified each of these");
  });

  it("says the run did not finish cleanly when there is no summary and uses the log times", () => {
    const markdown = buildReport(
      input({
        summary: null,
        before: null,
        logLines: [
          logLine("2026-03-04T01:00:00.000Z", "writer", "start"),
          logLine("2026-03-04T01:30:00.000Z", "crew", "end"),
        ],
      }),
    );
    expect(markdown).toContain("Started: 2026-03-04T01:00:00.000Z.");
    expect(markdown).toContain("Ended: 2026-03-04T01:30:00.000Z.");
    expect(markdown).toContain("Duration: 30 min 0 s.");
    expect(markdown).toContain("The run did not finish cleanly: it wrote no crew summary.");
    expect(markdown).toContain("Mutation score before: not available.");
    expect(markdown).toContain(`- ${NO_SUMMARY}`);
    expect(markdown).toContain("The run wrote no crew summary, so it did not finish cleanly.");
    expect(markdown).toContain(`## Proven tests\n\n${NO_SUMMARY}`);
  });

  it("reports unknown times when there is no summary and no log", () => {
    const markdown = buildReport(input({ summary: null, logLines: [] }));
    expect(markdown).toContain("Started: unknown.");
    expect(markdown).toContain("Ended: unknown.");
    expect(markdown).not.toContain("Duration:");
  });

  it("omits the duration when the times cannot be parsed", () => {
    const markdown = buildReport(input({ summary: summary({ startedAt: "soon", endedAt: "later" }) }));
    expect(markdown).toContain("Started: soon.");
    expect(markdown).not.toContain("Duration:");
  });

  it("asks for a rescore when no after data exists and skips the re-run section", () => {
    const markdown = buildReport(input({ after: null, afterSurvivorIds: null }));
    expect(markdown).toContain("After score not measured; run temper rescore.");
    expect(markdown).not.toContain("## Checked by an independent re-run");
  });

  it("names a proven mutant that still survives the re-run", () => {
    const markdown = buildReport(
      input({
        after: AFTER,
        afterSurvivorIds: ["m1", "m9"],
        summary: summary({ counts: { proven: 2, gaveUp: 0, errored: 0, remaining: 0 }, outcomes: [outcome(), outcome({ mutantId: "m2", line: 9 })] }),
      }),
    );
    expect(markdown).toContain("Confirmed by the re-run: 1 of 2 proven mutants.");
    expect(markdown).toContain(
      "- m1 at src/a.ts:4 still survives the re-run: the Referee proved it, the re-run disagrees.",
    );
    expect(markdown).not.toContain("m2 at src/a.ts:9 still survives");
  });

  it("uses singular wording for one proven mutant", () => {
    const markdown = buildReport(
      input({ after: AFTER, afterSurvivorIds: [], summary: summary({ counts: { proven: 1, gaveUp: 0, errored: 0, remaining: 0 }, outcomes: [outcome()] }) }),
    );
    expect(markdown).toContain("Confirmed by the re-run: 1 of 1 proven mutant.");
  });

  it("labels a claimed equivalent outcome and a tried and failed one", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          counts: { proven: 0, gaveUp: 2, errored: 0, remaining: 0 },
          outcomes: [
            outcome({ mutantId: "m4", state: "gave_up", verdictKind: "claimed_equivalent", reason: "no test can catch it" }),
            outcome({ mutantId: "m5", state: "gave_up", verdictKind: "not_killing", reason: "passes on both" }),
          ],
        }),
      }),
    );
    expect(markdown).toContain("| m4 | src/a.ts:4 | BooleanLiteral | 1 | claimed by the model, not verified: no test can catch it |");
    expect(markdown).toContain("| m5 | src/a.ts:4 | BooleanLiteral | 1 | tried and failed: passes on both |");
  });

  it("labels a planted bug that does not compile as cannot be planted", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          counts: { proven: 0, gaveUp: 1, errored: 0, remaining: 0 },
          outcomes: [outcome({ mutantId: "m6", state: "gave_up", verdictKind: "inconclusive", reason: DOES_NOT_COMPILE })],
        }),
      }),
    );
    expect(markdown).toContain(`| m6 | src/a.ts:4 | BooleanLiteral | 1 | cannot be planted: ${DOES_NOT_COMPILE} |`);
  });

  it("lists errored mutants with their error", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          counts: { proven: 0, gaveUp: 0, errored: 1, remaining: 0 },
          outcomes: [outcome({ mutantId: "m3", line: 3, state: "errored", reason: "boom | bang" })],
        }),
      }),
    );
    expect(markdown).toContain("- m3 at src/a.ts:3 errored: boom | bang");
    expect(markdown).toContain("Errored: 1.");
  });

  it("writes the all-zero sentence only when every count is zero", () => {
    const clean = buildReport(input());
    expect(clean).toContain(`## What went wrong\n\n${CLEAN}\n\n## Cost`);
    const retried = buildReport(input({ summary: summary({ outcomes: [outcome({ attempts: 2 })] }) }));
    expect(retried).not.toContain(CLEAN);
    expect(retried).toContain("- 1 mutant needed more than one attempt.");
  });

  it("uses plural wording for several retried mutants", () => {
    const markdown = buildReport(
      input({ summary: summary({ outcomes: [outcome({ attempts: 2 }), outcome({ mutantId: "m2", attempts: 3 })] }) }),
    );
    expect(markdown).toContain("- 2 mutants needed more than one attempt.");
  });

  it("escapes pipes and newlines inside table cells", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          counts: { proven: 1, gaveUp: 1, errored: 0, remaining: 0 },
          outcomes: [
            outcome({ testFile: "test/a|b.test.ts" }),
            outcome({ mutantId: "m2", state: "gave_up", verdictKind: "not_killing", reason: "first line\nsecond | part" }),
          ],
        }),
      }),
    );
    expect(markdown).toContain("| m1 | src/a.ts:4 | BooleanLiteral | 1 | test/a\\|b.test.ts |");
    expect(markdown).toContain("| m2 | src/a.ts:4 | BooleanLiteral | 1 | tried and failed: first line second \\| part |");
  });

  it("caps a reason in a table at 160 characters", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          counts: { proven: 0, gaveUp: 1, errored: 0, remaining: 0 },
          outcomes: [outcome({ state: "gave_up", verdictKind: "not_killing", reason: "x".repeat(200) })],
        }),
      }),
    );
    expect(markdown).toContain(`${"x".repeat(157)}...`);
    expect(markdown).not.toContain("x".repeat(158));
  });

  it("reports a broken ledger with the receipt number", () => {
    const markdown = buildReport(input({ ledger: { ok: false, count: 2, brokenAt: 2 } }));
    expect(markdown).toContain("The ledger does not verify.");
    expect(markdown).toContain("Verify: broken at receipt 2.");
    expect(markdown).not.toContain(CLEAN);
  });

  it("says an unreadable ledger has unknown length and head", () => {
    const markdown = buildReport(input({ ledger: { ok: false, count: 0 } }));
    expect(markdown).toContain("The ledger could not be read, so its length and head hash are unknown.");
    expect(markdown).toContain("Verify: failed.");
    expect(markdown).not.toContain("Ledger length:");
  });

  it("shows the ledger length, the head hash and the compare sentence", () => {
    const head = "cd".repeat(32);
    const markdown = buildReport(input({ receipts: [receiptOf("proven"), receiptOf("proven", head)], ledger: { ok: true, count: 2 } }));
    expect(markdown).toContain("Ledger length: 2.");
    expect(markdown).toContain(`Head hash: ${head}.`);
    expect(markdown).toContain("Verify: ok.");
    expect(markdown).toContain("Compare this head hash with the one printed at the end of the run.");
  });

  it("shows no head hash for an empty ledger", () => {
    expect(buildReport(input())).toContain("Head hash: none.");
  });

  it("counts ledger verdicts other than proven", () => {
    const markdown = buildReport(
      input({
        receipts: [receiptOf("not_killing"), receiptOf("not_killing"), receiptOf("broken_test"), receiptOf("proven")],
        ledger: { ok: true, count: 4 },
      }),
    );
    expect(markdown).toContain("Ledger verdicts other than proven: 2 not_killing, 1 broken_test.");
  });

  it("counts writer failures, permission refusals, provider waits and crashes from the log", () => {
    const at = "2026-03-04T01:00:00.000Z";
    const markdown = buildReport(
      input({
        logLines: [
          logLine(at, "writer", "step failed: compile error"),
          logLine(at, "writer", "asked for a permission to write"),
          logLine(at, "writer", "asked for a permission to run"),
          logLine(at, "judge", "Tirion unavailable, waiting"),
          logLine(at, "crew", "taking over interrupted step 3"),
          logLine(at, "crew", "took over the lock"),
        ],
      }),
    );
    expect(markdown).toContain("- 1 writer failure recorded in the log.");
    expect(markdown).toContain("- 2 permission refusals from the writer.");
    expect(markdown).toContain('- 1 provider wait: the log says "Tirion unavailable".');
    expect(markdown).toContain("- 1 crash survived: the run was killed and started again.");
    expect(markdown).toContain("- 1 interrupted step run again from the start.");
  });

  it("uses singular wording for one crash", () => {
    const markdown = buildReport(input({ logLines: [logLine(START, "crew", "took over the lock")] }));
    expect(markdown).toContain("- 1 crash survived: the run was killed and started again.");
    expect(markdown).not.toContain("interrupted step");
  });

  it("counts one crash once even though it leaves a lock and an interrupted step", () => {
    const markdown = buildReport(
      input({
        logLines: [
          logLine(START, "crew", "took over the lock left by dead pid 7"),
          logLine(START, "crew", "taking over interrupted step write of epoch 5-a1-r0"),
        ],
      }),
    );
    expect(markdown).toContain("- 1 crash survived");
    expect(markdown).toContain("- 1 interrupted step run again from the start.");
  });

  it("does not call a clean resume a crash", () => {
    const markdown = buildReport(input({ logLines: [logLine(START, "crew", "resumed run run-1")] }));
    expect(markdown).not.toContain("crash");
  });

  it("measures a resumed run from the first log line, not from the last process start", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          startedAt: "2026-03-04T00:03:00.000Z",
          endedAt: "2026-03-04T00:04:00.000Z",
          counts: { proven: 2, gaveUp: 2, errored: 0, remaining: 0 },
        }),
        logLines: [logLine("2026-03-04T00:00:00.000Z", "crew", "new run run-1")],
      }),
    );
    expect(markdown).toContain("Started: 2026-03-04T00:00:00.000Z.");
    expect(markdown).toContain("Duration: 4 min 0 s.");
    expect(markdown).toContain("Mutants settled per hour: 60.0.");
  });

  it.each([
    [45_000, "Duration: 45 s."],
    [90_000, "Duration: 1 min 30 s."],
    [5_400_000, "Duration: 1 h 30 min."],
  ])("formats a %i ms run as readable text", (ms, text) => {
    const end = new Date(Date.parse(START) + ms).toISOString();
    const markdown = buildReport(input({ summary: summary({ endedAt: end }), logLines: [] }));
    expect(markdown).toContain(text);
  });

  it("does not count a failed line from a role other than the writer", () => {
    const markdown = buildReport(input({ logLines: [logLine(START, "judge", "step failed: slow")] }));
    expect(markdown).toContain(CLEAN);
  });

  it("reports an unclean stop reason", () => {
    const markdown = buildReport(input({ summary: summary({ stopReason: "aborted" }) }));
    expect(markdown).toContain("Stop reason: someone stopped the run with a signal.");
    expect(markdown).toContain("- The run did not stop cleanly: someone stopped the run with a signal.");
  });

  it("writes the cost, and the settled rate when both times exist", () => {
    const markdown = buildReport(
      input({ summary: summary({ counts: { proven: 2, gaveUp: 2, errored: 0, remaining: 1 } }) }),
    );
    expect(markdown).toContain("- Tokens: 10 in, 5 out.");
    expect(markdown).toContain("- Steps: 2 replayed, 3 fresh.");
    expect(markdown).toContain("- Mutants settled per hour: 2.0.");
  });

  it("omits the settled rate when the run has no elapsed time", () => {
    const markdown = buildReport(input({ summary: summary({ startedAt: NOW, endedAt: NOW }) }));
    expect(markdown).not.toContain("settled per hour");
  });

  it("writes the no-summary sentence in the cost and re-run sections", () => {
    const markdown = buildReport(input({ summary: null, afterSurvivorIds: ["m1"] }));
    expect(markdown).toContain(`## Cost\n\n${NO_SUMMARY}`);
    expect(markdown).toContain(`## Checked by an independent re-run\n\n- ${NO_SUMMARY}`);
  });

  it("ends with the limits sentences", () => {
    const markdown = buildReport(input());
    expect(markdown).toContain(
      "A proven test catches only the planted bug it was judged against. " +
        "Claimed equivalent bugs are the model's claim and nobody checked them. " +
        "Mutants not reached were not tried.",
    );
  });
});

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

function withPulls(records: PullRecord[]): ReportInput {
  return input({ pulls: { repo: "o/r", records } });
}

describe("pull requests in the report", () => {
  it.each([
    ["merged", "merged after SonarQube and the other checks passed"],
    ["open_gate_passed", "checks passed, merge is switched off"],
    ["gate_failed", "blocked: a check failed, left open"],
    ["gate_timeout", "blocked: the checks did not finish, left open"],
    ["error", "error"],
  ] as const)("writes the wording for %s", (state, wording) => {
    const markdown = buildReport(withPulls([pullRecord({ state })]));
    expect(markdown).toContain(`| m1 | [#7](https://github.com/o/r/pull/7) | ${wording} | checks passed |`);
  });

  it("explains the merge rule and places the table after the proven tests", () => {
    const markdown = buildReport(withPulls([pullRecord()]));
    expect(markdown).toContain("Each pull request merges only when the SonarQube check and every other check on it pass.");
    expect(markdown).toContain("| Mutant | Pull request | Result | Detail |");
    expect(markdown.indexOf("## Pull requests")).toBeGreaterThan(markdown.indexOf("## Proven tests"));
    expect(markdown.indexOf("## Pull requests")).toBeLessThan(markdown.indexOf("## Gave up"));
  });

  it("shows none for a pull request never opened and escapes its detail", () => {
    const markdown = buildReport(withPulls([pullRecord({ state: "error", prNumber: null, url: null, detail: "boom | bang\nnext" })]));
    expect(markdown).toContain("| m1 | none | error | boom \\| bang next |");
  });

  it("caps a pull request detail at 160 characters", () => {
    const markdown = buildReport(withPulls([pullRecord({ detail: "d".repeat(200) })]));
    expect(markdown).toContain(`| ${"d".repeat(157)}... |`);
  });

  it("says no pull requests were published when there is no pulls file", () => {
    const markdown = buildReport(input());
    expect(markdown).toContain("No pull requests were published.");
    expect(markdown).toContain("Pull requests: not published; run temper publish.");
  });

  it("counts opened, merged, blocked and errored pull requests in the result", () => {
    const markdown = buildReport(
      withPulls([
        pullRecord({ state: "merged" }),
        pullRecord({ mutantId: "m2", state: "open_gate_passed", prNumber: 8, url: "https://github.com/o/r/pull/8" }),
        pullRecord({ mutantId: "m3", state: "gate_failed", prNumber: 9, url: "https://github.com/o/r/pull/9" }),
        pullRecord({ mutantId: "m4", state: "error", prNumber: null, url: null }),
      ]),
    );
    expect(markdown).toContain("- Pull requests: 3 opened, 1 merged after the checks passed, 1 blocked, 1 errored.");
  });

  it("does not show the all-clear sentence when a pull request is blocked or errored", () => {
    const blocked = buildReport(withPulls([pullRecord({ state: "gate_failed" })]));
    expect(blocked).not.toContain(CLEAN);
    expect(blocked).toContain("- 1 pull request blocked by a check and left open.");
    const errored = buildReport(withPulls([pullRecord({ state: "error", prNumber: null, url: null })]));
    expect(errored).not.toContain(CLEAN);
    expect(errored).toContain("- 1 pull request errored.");
  });

  it("keeps the all-clear sentence when every pull request merged", () => {
    expect(buildReport(withPulls([pullRecord()]))).toContain(`## What went wrong\n\n${CLEAN}\n\n## Cost`);
  });
});

function provenSummary(ids: string[]): CrewSummary {
  return summary({
    counts: { proven: ids.length, gaveUp: 0, errored: 0, remaining: 0 },
    outcomes: ids.map((mutantId) => outcome({ mutantId })),
  });
}

function rerunInput(ids: string[], survivors: string[], records: PullRecord[] | null): ReportInput {
  return input({
    after: AFTER,
    afterSurvivorIds: survivors,
    summary: provenSummary(ids),
    pulls: records === null ? null : { repo: "o/r", records },
  });
}

describe("re-run section and merged tests", () => {
  it("does not call an unmerged proven mutant a disagreement", () => {
    const markdown = buildReport(rerunInput(["m1", "m2"], ["m2"], [pullRecord()]));
    expect(markdown).toContain("Confirmed by the re-run: 1 of 1 merged proven mutant.");
    expect(markdown).toContain(
      "- Not part of the re-run: 1 proven mutant not merged, so the re-run did not include its test.",
    );
    expect(markdown).not.toContain("still survives the re-run");
  });

  it("uses plural wording when several proven mutants are not merged", () => {
    const markdown = buildReport(rerunInput(["m1", "m2"], [], [pullRecord({ state: "gate_failed" })]));
    expect(markdown).toContain("Confirmed by the re-run: 0 of 0 merged proven mutants.");
    expect(markdown).toContain(
      "- Not part of the re-run: 2 proven mutants not merged, so the re-run did not include their tests.",
    );
  });

  it("still lists a merged proven mutant that survives the re-run", () => {
    const markdown = buildReport(rerunInput(["m1"], ["m1"], [pullRecord()]));
    expect(markdown).toContain("Confirmed by the re-run: 0 of 1 merged proven mutant.");
    expect(markdown).toContain(
      "- m1 at src/a.ts:4 still survives the re-run: the Referee proved it, the re-run disagrees.",
    );
    expect(markdown).not.toContain("Not part of the re-run");
  });

  it("keeps the old behaviour when there are no pull request records", () => {
    const markdown = buildReport(rerunInput(["m1", "m2"], ["m2"], null));
    expect(markdown).toContain("Confirmed by the re-run: 1 of 2 proven mutants.");
    expect(markdown).toContain("m2 at src/a.ts:4 still survives the re-run");
    expect(markdown).not.toContain("Not part of the re-run");
  });
});

function blockedRecords(numbers: number[]): PullRecord[] {
  return numbers.map((prNumber) => pullRecord({ mutantId: `b${prNumber}`, prNumber, state: "gate_failed" }));
}

describe("next steps", () => {
  const heading = "## Next steps\n\n";

  it("sits between the Result section and the re-run section", () => {
    const markdown = buildReport(rerunInput([], [], null));
    expect(markdown.indexOf("## Next steps")).toBeGreaterThan(markdown.indexOf("## Result"));
    expect(markdown.indexOf("## Next steps")).toBeLessThan(markdown.indexOf("## Checked by an independent re-run"));
  });

  it("says nothing needs action when there is nothing to do", () => {
    expect(buildReport(input())).toContain(`${heading}- Nothing needs action.\n`);
  });

  it("says the crew summary is missing when there is none", () => {
    expect(buildReport(input({ summary: null }))).toContain(`${heading}- ${NO_SUMMARY}\n`);
  });

  it("asks for a publish when proven tests have no pull request file", () => {
    const markdown = buildReport(input({ summary: provenSummary(["m1", "m2"]) }));
    expect(markdown).toContain("- No pull requests were opened for 2 proven tests. Run temper publish.");
    expect(markdown).not.toContain("Nothing needs action.");
  });

  it("counts proven tests that were not merged", () => {
    const markdown = buildReport(rerunInput(["m1", "m2", "m3"], [], [pullRecord()]));
    expect(markdown).toContain("- 2 proven tests not merged. Run temper publish again to open and merge them.");
  });

  it("uses singular wording for one unmerged proven test", () => {
    const markdown = buildReport(rerunInput(["m1", "m2"], [], [pullRecord()]));
    expect(markdown).toContain("- 1 proven test not merged. Run temper publish again to open and merge it.");
  });

  it("has no publish step when every proven test merged", () => {
    const markdown = buildReport(rerunInput(["m1"], [], [pullRecord()]));
    expect(markdown).toContain(`${heading}- Nothing needs action.\n`);
  });

  it("lists the pull requests left blocked or open", () => {
    const records = [
      pullRecord({ mutantId: "m1", prNumber: 12, state: "gate_failed" }),
      pullRecord({ mutantId: "m2", prNumber: 15, state: "open_gate_passed" }),
      pullRecord({ mutantId: "m3", prNumber: 16, state: "merged" }),
    ];
    const markdown = buildReport(rerunInput(["m1", "m2", "m3"], [], records));
    expect(markdown).toContain("- 2 pull requests blocked or left open: #12, #15.");
  });

  it("uses singular wording for one blocked pull request and skips unopened ones", () => {
    const records = [
      pullRecord({ prNumber: 12, state: "gate_timeout" }),
      pullRecord({ mutantId: "m2", prNumber: null, url: null, state: "error" }),
    ];
    const markdown = buildReport(withPulls(records));
    expect(markdown).toContain("- 1 pull request blocked or left open: #12.");
  });

  it("lists at most five blocked pull requests and counts the rest", () => {
    const markdown = buildReport(withPulls(blockedRecords([1, 2, 3, 4, 5, 6, 7])));
    expect(markdown).toContain("- 7 pull requests blocked or left open: #1, #2, #3, #4, #5 and 2 more.");
  });

  it("does not add an and-more tail for exactly five", () => {
    const markdown = buildReport(withPulls(blockedRecords([1, 2, 3, 4, 5])));
    expect(markdown).toContain("- 5 pull requests blocked or left open: #1, #2, #3, #4, #5.");
  });

  it("counts mutants not reached", () => {
    const many = buildReport(input({ summary: summary({ counts: { proven: 0, gaveUp: 0, errored: 0, remaining: 3 } }) }));
    expect(many).toContain("- 3 mutants not reached. Run the crew again to try them.");
    const one = buildReport(input({ summary: summary({ counts: { proven: 0, gaveUp: 0, errored: 0, remaining: 1 } }) }));
    expect(one).toContain("- 1 mutant not reached. Run the crew again to try it.");
  });

  it("orders the bullets: unmerged, blocked, not reached", () => {
    const markdown = buildReport(
      input({
        summary: summary({
          counts: { proven: 1, gaveUp: 0, errored: 0, remaining: 2 },
          outcomes: [outcome()],
        }),
        pulls: { repo: "o/r", records: blockedRecords([4]) },
      }),
    );
    const unmerged = markdown.indexOf("- 1 proven test not merged.");
    const blocked = markdown.indexOf("- 1 pull request blocked or left open: #4.");
    const unreached = markdown.indexOf("- 2 mutants not reached.");
    expect(unmerged).toBeGreaterThan(-1);
    expect(blocked).toBeGreaterThan(unmerged);
    expect(unreached).toBeGreaterThan(blocked);
  });
});

describe("no tests ran", () => {
  function inconclusive(reason: string): Receipt {
    const receipt = receiptOf("inconclusive");
    return { ...receipt, verdict: { ...receipt.verdict, reason } };
  }

  it("explains inconclusive judgments where no tests ran", () => {
    const markdown = buildReport(
      input({
        receipts: [inconclusive("no tests ran on the mutant"), inconclusive("no tests ran at all")],
        ledger: { ok: true, count: 2 },
      }),
    );
    expect(markdown).toContain(
      "- 2 judgments were inconclusive because no tests ran on the planted bug. " +
        "This often means the planted bug does not compile, so no test can run.",
    );
  });

  it("uses singular wording for one judgment", () => {
    const markdown = buildReport(input({ receipts: [inconclusive("no tests ran")], ledger: { ok: true, count: 1 } }));
    expect(markdown).toContain("- 1 judgment was inconclusive because no tests ran on the planted bug.");
  });

  it("counts planted bugs that do not compile apart from the old no tests ran reason", () => {
    const markdown = buildReport(
      input({
        receipts: [inconclusive(DOES_NOT_COMPILE), inconclusive(DOES_NOT_COMPILE), inconclusive("no tests ran on the mutant")],
        ledger: { ok: true, count: 3 },
      }),
    );
    const noTests = "- 1 judgment was inconclusive because no tests ran on the planted bug.";
    const noCompile =
      "- 2 judgments were inconclusive because the planted bug does not compile, so no test can run on it. " +
      "The crew does not retry these.";
    expect(markdown).toContain(noTests);
    expect(markdown).toContain(noCompile);
    expect(markdown.indexOf(noCompile)).toBeGreaterThan(markdown.indexOf(noTests));
  });

  it("stays silent for other inconclusive reasons and other verdicts", () => {
    const markdown = buildReport(
      input({
        receipts: [inconclusive("timeout"), receiptOf("broken_test")],
        ledger: { ok: true, count: 2 },
      }),
    );
    expect(markdown).toContain("Ledger verdicts other than proven: 1 inconclusive, 1 broken_test.");
    expect(markdown).not.toContain("no tests ran");
  });
});

describe("resultSection", () => {
  it("returns the Result section lines only", () => {
    const markdown = buildReport(input());
    const lines = resultSection(markdown);
    expect(lines[0]).toBe("## Result");
    expect(lines).toContain("- Mutation score before: 66.67% (4 of 6 caught).");
    expect(lines.some((line) => line.startsWith("## Proven tests"))).toBe(false);
  });

  it("returns nothing when there is no Result heading", () => {
    expect(resultSection("# nothing here")).toEqual([]);
  });

  it("runs to the end of the text when the Result section is last", () => {
    expect(resultSection("## Result\n\n- one")).toEqual(["## Result", "", "- one"]);
  });
});

describe("loadReportInput", () => {
  let dir: string;
  let config: TemperConfig;
  let stateDir: string;
  let runsDir: string;

  function writeJson(path: string, value: unknown): void {
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, JSON.stringify(value));
  }

  function fullState(): void {
    writeJson(join(stateDir, "scout.json"), { score: SCORE, mutants: [{ id: "m1" }] });
    writeJson(join(stateDir, "after", "scout.json"), { score: AFTER, mutants: [{ id: "m1" }, { id: "m2" }] });
    writeJson(join(stateDir, "crew-summary.json"), summary({ outcomes: [outcome()] }));
    writeJson(join(stateDir, "run.json"), { runId: "run-1", startedAt: START });
    new Ledger(join(stateDir, "receipts.jsonl")).append(verdictOf("proven"), "run-1", new Date(NOW));
    mkdirSync(runsDir, { recursive: true });
    writeFileSync(join(runsDir, "run-1.log"), `${logLine(START, "writer", "start")}\n`);
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "temper-report-"));
    stateDir = join(dir, "state");
    runsDir = join(dir, "runs");
    config = { stateDir, runsDir } as TemperConfig;
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("reads every file when all are present", () => {
    fullState();
    const loaded = loadReportInput(config, () => new Date(NOW));
    expect(loaded.runId).toBe("run-1");
    expect(loaded.before).toEqual(SCORE);
    expect(loaded.after).toEqual(AFTER);
    expect(loaded.afterSurvivorIds).toEqual(["m1", "m2"]);
    expect(loaded.summary?.outcomes).toHaveLength(1);
    expect(loaded.receipts).toHaveLength(1);
    expect(loaded.ledger).toEqual({ ok: true, count: 1, brokenAt: undefined });
    expect(loaded.logLines).toEqual([logLine(START, "writer", "start")]);
    expect(loaded.generatedAt).toBe(NOW);
  });

  it("returns empty data when every file is missing", () => {
    const loaded = loadReportInput(config, () => new Date(NOW));
    expect(loaded).toEqual({
      runId: null,
      before: null,
      after: null,
      afterSurvivorIds: null,
      summary: null,
      pulls: null,
      receipts: [],
      ledger: { ok: true, count: 0, brokenAt: undefined },
      logLines: [],
      generatedAt: NOW,
    });
  });

  it("takes the run id from the summary when run.json is missing", () => {
    writeJson(join(stateDir, "crew-summary.json"), summary({ runId: "run-9" }));
    expect(loadReportInput(config).runId).toBe("run-9");
  });

  it("treats a corrupt scout.json as missing and keeps the other files", () => {
    fullState();
    writeFileSync(join(stateDir, "scout.json"), "{not json");
    const loaded = loadReportInput(config);
    expect(loaded.before).toBeNull();
    expect(loaded.after).toEqual(AFTER);
    expect(loaded.summary).not.toBeNull();
  });

  it("ignores scout data without a score and non-record survivors", () => {
    writeJson(join(stateDir, "scout.json"), { score: "high", mutants: [] });
    writeJson(join(stateDir, "after", "scout.json"), { score: SCORE, mutants: [null, { id: "m7" }, { id: 3 }] });
    const loaded = loadReportInput(config);
    expect(loaded.before).toBeNull();
    expect(loaded.afterSurvivorIds).toEqual(["m7"]);
  });

  it("treats a summary with a missing field as missing", () => {
    writeJson(join(stateDir, "crew-summary.json"), { runId: "run-1" });
    expect(loadReportInput(config).summary).toBeNull();
  });

  it("reads pulls.json when present", () => {
    writeJson(join(stateDir, "pulls.json"), { runId: "run-1", repo: "o/r", records: [pullRecord()] });
    expect(loadReportInput(config).pulls).toEqual({ repo: "o/r", records: [pullRecord()] });
  });

  it("treats a missing pulls.json as null", () => {
    expect(loadReportInput(config).pulls).toBeNull();
  });

  it("treats a corrupt pulls.json as null", () => {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(join(stateDir, "pulls.json"), "{not json");
    expect(loadReportInput(config).pulls).toBeNull();
    writeJson(join(stateDir, "pulls.json"), { repo: "o/r", records: [{ mutantId: "m1", state: "weird" }] });
    expect(loadReportInput(config).pulls).toBeNull();
  });

  it("treats an unreadable ledger as not verified", () => {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(join(stateDir, "receipts.jsonl"), "garbage line\n");
    const loaded = loadReportInput(config);
    expect(loaded.ledger).toEqual({ ok: false, count: 0 });
    expect(loaded.receipts).toEqual([]);
  });
});
