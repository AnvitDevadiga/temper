import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FileOmegaDurableTaskJournalStore, runOmegaDurableTaskEpoch } from "@future-agi/omega-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PublishConfig, TemperConfig } from "../src/config.js";
import type { CrewSummary, MutantOutcome } from "../src/crew.js";
import type { ExecResult } from "../src/exec.js";
import { Ledger } from "../src/ledger.js";
import { runPublish, type PublishOptions } from "../src/publish.js";
import { readLog, RunLog } from "../src/runlog.js";
import type { Mutant } from "../src/types.js";
import { issueVerdict } from "../src/verdict.js";

interface Fixture {
  root: string;
  repo: string;
  state: string;
  ledgerPath: string;
}

interface Call {
  command: string;
  args: string[];
  stdout: string;
}

type Reply = ExecResult | ((command: string, args: string[]) => ExecResult);

const REPO = "acme/temper";
const ORIGIN = "https://github.com/acme/temper.git";
const ALLOWED = "test/mutants";
const CHECK = "SonarQube";
const RUN = "run-1";
const TASK = `temper-publish-${RUN}`;
const START = new Date("2026-05-01T00:00:00.000Z");
const MINUTE_MS = 60_000;
const POLL_MS = 30_000;
const SUBJECT_1 = "Add test for mutant 1 in src/math.ts:1";
const SUMMARY = "crew-summary.json";
const SCOUT = "scout.json";
const PULLS = "pulls.json";
const JOURNAL = "publish-journal.json";
const LOG = "publish.log";

let fx: Fixture;
let clock: Date;
let sleeps: number[] = [];
const runs: Call[][] = [];

function mutantOf(id: number): Mutant {
  return {
    id: String(id),
    file: "src/math.ts",
    mutator: "ArithmeticOperator",
    replacement: "-",
    start: { line: id, column: 1 },
    end: { line: id, column: 2 },
    status: "Survived",
    original: "+",
  };
}

const MUTANTS = [1, 2, 3].map(mutantOf);

function testPathOf(id: string): string {
  return `${ALLOWED}/math-ts-m${id}.test.ts`;
}

const TEST_1 = testPathOf("1");

function pullUrl(number: number): string {
  return `https://github.com/${REPO}/pull/${number}`;
}

function reply(exitCode: number, stdout = "", stderr = ""): ExecResult {
  return { exitCode, signal: null, stdout, stderr, timedOut: false, durationMs: 1 };
}

function checks(entries: Array<[string, string]>): ExecResult {
  return reply(0, JSON.stringify(entries.map(([name, bucket]) => ({ name, bucket }))));
}

const PASSING = checks([[CHECK, "pass"]]);

function sequence(...replies: ExecResult[]): () => ExecResult {
  let index = 0;
  return () => {
    const next = replies[Math.min(index, replies.length - 1)];
    index += 1;
    if (next === undefined) throw new Error("sequence needs at least one reply");
    return next;
  };
}

function keyOf(call: Pick<Call, "command" | "args">): string {
  return [call.command, ...call.args].join(" ");
}

function callOf(call: Call): string[] {
  return [call.command, ...call.args];
}

function replyOf(value: Reply, command: string, args: string[]): ExecResult {
  return typeof value === "function" ? value(command, args) : value;
}

function hasCall(fake: FakeExec, prefix: string): boolean {
  return fake.calls.some((call) => keyOf(call).startsWith(prefix));
}

function createdBody(fake: FakeExec): string {
  const create = fake.calls.find((call) => call.command === "gh" && call.args[1] === "create");
  if (create === undefined) return "";
  return create.args[create.args.length - 1] ?? "";
}

class FakeExec {
  readonly calls: Call[] = [];
  readonly merged = new Set<number>();
  private readonly rules: Array<{ pattern: string; reply: Reply }> = [];

  constructor() {
    runs.push(this.calls);
  }

  on(pattern: string, value: Reply): void {
    this.rules.push({ pattern, reply: value });
  }

  readonly exec = async (command: string, args: string[]): Promise<ExecResult> => {
    const key = keyOf({ command, args });
    const rule = this.rules.find((item) => key === item.pattern || key.startsWith(`${item.pattern} `));
    const result = rule === undefined ? this.defaultReply(command, args) : replyOf(rule.reply, command, args);
    this.calls.push({ command, args, stdout: result.stdout });
    return result;
  };

  private defaultReply(command: string, args: string[]): ExecResult {
    const key = keyOf({ command, args });
    if (key === "git remote get-url origin") return reply(0, ORIGIN);
    if (key.startsWith("git rev-parse") || key.startsWith("git diff --cached")) return reply(1);
    if (key.startsWith("gh pr list")) return reply(0, "[]");
    if (key.startsWith("gh pr checks")) return PASSING;
    if (key.startsWith("gh pr merge")) {
      this.merged.add(Number(args[2]));
      return reply(0);
    }
    if (key.startsWith("gh pr view")) return this.viewReply(args[2] ?? "");
    return reply(0);
  }

  private viewReply(target: string): ExecResult {
    if (/^\d+$/.test(target)) {
      return reply(0, JSON.stringify({ state: this.merged.has(Number(target)) ? "MERGED" : "OPEN" }));
    }
    const number = 100 + Number(target.slice(target.lastIndexOf("/m") + 2));
    return reply(0, JSON.stringify({ number, url: pullUrl(number) }));
  }
}

function baseConfig(): TemperConfig {
  return {
    repoDir: fx.repo,
    stateDir: fx.state,
    runsDir: join(fx.root, "runs"),
    runner: "jest",
    env: {},
    mutate: ["src/**/*.ts"],
    allowedTestDir: ALLOWED,
    tsconfig: null,
    testTimeoutMs: 1000,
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
  };
}

function publishSettings(overrides: Partial<PublishConfig> = {}): PublishConfig {
  return {
    repo: REPO,
    baseBranch: "main",
    requiredCheck: CHECK,
    checkTimeoutMin: 45,
    pollSeconds: 30,
    merge: true,
    maxPulls: 100,
    branchPrefix: "temper",
    ...overrides,
  };
}

function optionsWith(fake: FakeExec, overrides: Partial<PublishOptions> = {}, publish: Partial<PublishConfig> = {}): PublishOptions {
  return {
    config: { ...baseConfig(), publish: publishSettings(publish) },
    log: new RunLog(join(fx.state, LOG)),
    ledger: new Ledger(fx.ledgerPath),
    runId: RUN,
    exec: fake.exec,
    sleep: async (ms) => {
      sleeps.push(ms);
      clock = new Date(clock.getTime() + ms);
    },
    now: () => clock,
    ...overrides,
  };
}

function provenOutcome(id: string, testFile = testPathOf(id)): MutantOutcome {
  return {
    mutantId: id,
    file: "src/math.ts",
    line: Number(id),
    mutator: "ArithmeticOperator",
    state: "proven",
    attempts: 1,
    reason: "proven",
    testFile,
    verdictKind: "proven",
  };
}

async function writeState(outcomes: MutantOutcome[], mutants: Mutant[] = MUTANTS): Promise<void> {
  const summary: CrewSummary = {
    runId: RUN,
    stopReason: "finished",
    outcomes,
    counts: { proven: outcomes.length, gaveUp: 0, errored: 0, remaining: 0 },
    tokens: { input: 0, output: 0 },
    replayedSteps: 0,
    freshSteps: 0,
    startedAt: START.toISOString(),
    endedAt: START.toISOString(),
  };
  await writeFile(join(fx.state, SUMMARY), JSON.stringify(summary));
  await writeFile(join(fx.state, SCOUT), JSON.stringify({ mutants }));
}

function receiptFor(id: string): void {
  const verdict = issueVerdict({
    kind: "proven",
    reason: "proven",
    mutantId: id,
    mutantFile: "src/math.ts",
    mutantLine: Number(id),
    mutator: "ArithmeticOperator",
    testFile: testPathOf(id),
    testSha256: "a".repeat(64),
    killedBy: [],
    onOriginal: null,
    onMutant: null,
    startedAt: START.toISOString(),
    durationMs: 1,
  });
  new Ledger(fx.ledgerPath).append(verdict, RUN);
}

async function crashOpenStep(mutantId: string): Promise<void> {
  const journal = new FileOmegaDurableTaskJournalStore(join(fx.state, JOURNAL));
  let started!: () => void;
  const reached = new Promise<void>((resolve) => {
    started = resolve;
  });
  void runOmegaDurableTaskEpoch({
    taskId: TASK,
    epochId: `m${mutantId}-open`,
    steps: [
      {
        stepId: "open",
        stepKind: "activity",
        handler: () => {
          started();
          return new Promise<never>(() => {});
        },
      },
    ],
    journal,
  });
  await reached;
}

beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), "temper-publish-"));
  fx = { root, repo: join(root, "repo"), state: join(root, "state"), ledgerPath: join(root, "state", "ledger.jsonl") };
  await mkdir(fx.repo, { recursive: true });
  await mkdir(fx.state, { recursive: true });
  clock = START;
  sleeps = [];
});

afterEach(async () => {
  await rm(fx.root, { recursive: true, force: true });
});

describe("runPublish: refusals", () => {
  it("refuses an origin that is another repository before any push", async () => {
    const fake = new FakeExec();
    fake.on("git remote get-url origin", reply(0, "https://github.com/other/temper.git"));
    await writeState([provenOutcome("1")]);
    await expect(runPublish(optionsWith(fake))).rejects.toThrow("origin is not acme/temper");
    expect(fake.calls.map(keyOf)).toEqual(["git remote get-url origin"]);
  });

  it("refuses when gh is not authenticated", async () => {
    const fake = new FakeExec();
    fake.on("gh auth status", reply(1, "", "not logged in"));
    await writeState([provenOutcome("1")]);
    await expect(runPublish(optionsWith(fake))).rejects.toThrow("gh is not authenticated");
    expect(hasCall(fake, "git push")).toBe(false);
  });

  it("refuses when no publish section is configured", async () => {
    const fake = new FakeExec();
    const options = { ...optionsWith(fake), config: { ...baseConfig(), publish: null } };
    await expect(runPublish(options)).rejects.toThrow("publish is not configured");
    expect(fake.calls).toEqual([]);
  });

  it("names the missing crew summary", async () => {
    const fake = new FakeExec();
    await expect(runPublish(optionsWith(fake))).rejects.toThrow("crew-summary.json not found");
  });
});

describe("runPublish: a separate branch prefix", () => {
  it("ignores an earlier merged pull request that used the default prefix", async () => {
    await writeState([provenOutcome("1")]);
    receiptFor("1");
    const fake = new FakeExec();
    const earlier = JSON.stringify([{ number: 7, url: pullUrl(7), state: "MERGED" }]);
    fake.on(`gh pr list -R ${REPO} --head temper/m1 --state all --json number,url,state`, reply(0, earlier, ""));
    const summary = await runPublish(optionsWith(fake, {}, { branchPrefix: "temper-pass2" }));
    const keys = fake.calls.map(keyOf);
    expect(keys.some((key) => key.includes("--head temper/m1"))).toBe(false);
    expect(keys).toContain("git switch -c temper-pass2/m1 origin/main");
    expect(keys).toContain("git push origin temper-pass2/m1");
    expect(summary).toMatchObject({ merged: 1, blocked: 0, errored: 0 });
    expect(summary.records[0]).toMatchObject({ branch: "temper-pass2/m1", prNumber: 101, state: "merged" });
  });
});

describe("runPublish: one pull request end to end", () => {
  it("opens, gates and merges one proven mutant with the exact command sequence", async () => {
    await writeState([provenOutcome("1")]);
    receiptFor("1");
    const fake = new FakeExec();
    const summary = await runPublish(optionsWith(fake));
    expect(fake.calls.map(callOf)).toEqual([
      ["git", "remote", "get-url", "origin"],
      ["gh", "auth", "status"],
      ["git", "fetch", "origin", "main"],
      ["gh", "pr", "list", "-R", REPO, "--head", "temper/m1", "--state", "all", "--json", "number,url,state"],
      ["git", "rev-parse", "--verify", "--quiet", "refs/heads/temper/m1"],
      ["git", "switch", "-c", "temper/m1", "origin/main"],
      ["git", "add", "--", TEST_1],
      ["git", "diff", "--cached", "--quiet", "--", TEST_1],
      ["git", "commit", "-m", SUBJECT_1, "-m", "Mutator: ArithmeticOperator\nVerdict: proven", "--", TEST_1],
      ["git", "push", "origin", "temper/m1"],
      ["gh", "pr", "create", "-R", REPO, "--base", "main", "--head", "temper/m1", "--title", SUBJECT_1, "--body", expect.any(String)],
      ["gh", "pr", "view", "temper/m1", "-R", REPO, "--json", "number,url"],
      ["git", "switch", "main"],
      ["gh", "pr", "checks", "101", "-R", REPO, "--json", "name,bucket"],
      ["gh", "pr", "merge", "101", "-R", REPO, "--squash", "--delete-branch"],
      ["gh", "pr", "view", "101", "-R", REPO, "--json", "state"],
      ["git", "switch", "main"],
      ["git", "pull", "--ff-only", "origin", "main"],
    ]);
    const body = createdBody(fake);
    expect(body).toContain("Planted bug: src/math.ts line 1, mutator ArithmeticOperator.");
    expect(body).toContain(`Temper run: ${RUN}`);
    const hash = new Ledger(fx.ledgerPath).read()[0]?.hash;
    expect(hash).toBeDefined();
    expect(body).toContain(`Ledger: receipt 1, hash ${String(hash)}`);
    expect(fake.calls.filter((call) => keyOf(call).startsWith("gh pr merge"))).toHaveLength(1);
    expect(summary).toMatchObject({ merged: 1, blocked: 0, errored: 0, skipped: 0, stopReason: "finished" });
    expect(summary.records).toEqual([
      {
        mutantId: "1",
        testFile: TEST_1,
        branch: "temper/m1",
        prNumber: 101,
        url: pullUrl(101),
        state: "merged",
        detail: "the required check passed and the pull request was merged",
        receiptSeq: 1,
      },
    ]);
  });
});

describe("runPublish: opening pull requests", () => {
  it("opens every pull request before the first gate check and skips unproven outcomes", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2"), provenOutcome("3"), { ...provenOutcome("4"), state: "gave_up", testFile: null }]);
    const fake = new FakeExec();
    const summary = await runPublish(optionsWith(fake));
    const opening = fake.calls
      .map((call, index) => ({ call, index }))
      .filter(({ call }) => isPush(call) || (call.command === "gh" && call.args[1] === "create"));
    const firstCheck = fake.calls.findIndex((call) => call.command === "gh" && call.args[1] === "checks");
    expect(opening).toHaveLength(6);
    for (const { index } of opening) expect(index).toBeLessThan(firstCheck);
    expect(summary).toMatchObject({ merged: 3, stopReason: "finished" });
    expect(fake.calls.some((call) => keyOf(call).includes("temper/m4"))).toBe(false);
  });
});

describe("runPublish: gate", () => {
  it("records gate_failed and never merges when the required check fails", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr checks", checks([[CHECK, "fail"]]));
    const summary = await runPublish(optionsWith(fake));
    expect(summary).toMatchObject({ blocked: 1, merged: 0 });
    expect(summary.records[0]).toMatchObject({ state: "gate_failed", prNumber: 101 });
    expect(hasCall(fake, "gh pr merge")).toBe(false);
    expect(fake.merged.has(101)).toBe(false);
  });

  it("records gate_failed when another check fails while SonarQube passes", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr checks", checks([[CHECK, "pass"], ["lint", "fail"]]));
    const summary = await runPublish(optionsWith(fake));
    expect(summary.records[0]).toMatchObject({ state: "gate_failed" });
    expect(hasCall(fake, "gh pr merge")).toBe(false);
  });

  it("keeps polling while another check is pending, then merges", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr checks", sequence(checks([[CHECK, "pass"], ["build", "pending"]]), PASSING));
    const summary = await runPublish(optionsWith(fake));
    expect(sleeps).toEqual([POLL_MS]);
    expect(summary).toMatchObject({ merged: 1 });
    expect(summary.records[0]).toMatchObject({ state: "merged" });
  });

  it("times out as gate_timeout when the required check never appears, on the injected clock", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr checks", checks([["lint", "pass"]]));
    const summary = await runPublish(optionsWith(fake));
    expect(summary).toMatchObject({ blocked: 1, merged: 0 });
    expect(summary.records[0]).toMatchObject({ state: "gate_timeout" });
    expect(sleeps).toHaveLength(90);
    expect(sleeps.every((ms) => ms === POLL_MS)).toBe(true);
    expect(clock.getTime() - START.getTime()).toBe(45 * MINUTE_MS);
    expect(hasCall(fake, "gh pr merge")).toBe(false);
  });

  it("counts a cancelled required check as a failure", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr checks", checks([[CHECK, "cancel"]]));
    const summary = await runPublish(optionsWith(fake));
    expect(summary.records[0]).toMatchObject({ state: "gate_failed" });
    expect(hasCall(fake, "gh pr merge")).toBe(false);
  });

  it("counts a checks listing with no output as pending until a check reports", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr checks", sequence(reply(0, ""), PASSING));
    const summary = await runPublish(optionsWith(fake));
    expect(sleeps).toEqual([POLL_MS]);
    expect(summary.records[0]).toMatchObject({ state: "merged" });
  });
});

describe("runPublish: merge", () => {
  it("stops at open_gate_passed and never merges when merge is disabled", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    const summary = await runPublish(optionsWith(fake, {}, { merge: false }));
    expect(summary.records[0]).toMatchObject({
      state: "open_gate_passed",
      detail: "the required check passed; merge is disabled in config",
    });
    expect(hasCall(fake, "gh pr checks")).toBe(true);
    expect(hasCall(fake, "gh pr merge")).toBe(false);
  });
});

describe("runPublish: reuse", () => {
  it("reuses an open pull request without pushing or creating another", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr list", reply(0, JSON.stringify([{ number: 55, url: pullUrl(55), state: "OPEN" }])));
    const summary = await runPublish(optionsWith(fake));
    expect(hasCall(fake, "git add")).toBe(false);
    expect(hasCall(fake, "git push")).toBe(false);
    expect(hasCall(fake, "gh pr create")).toBe(false);
    expect(summary).toMatchObject({ merged: 1, skipped: 0 });
    expect(summary.records[0]).toMatchObject({ prNumber: 55, url: pullUrl(55), state: "merged" });
    expect(fake.merged.has(55)).toBe(true);
  });

  it("records an already merged pull request as skipped with no gate or merge", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr list", reply(0, JSON.stringify([{ number: 56, url: pullUrl(56), state: "MERGED" }])));
    const summary = await runPublish(optionsWith(fake));
    expect(hasCall(fake, "gh pr checks")).toBe(false);
    expect(hasCall(fake, "gh pr merge")).toBe(false);
    expect(hasCall(fake, "git push")).toBe(false);
    expect(summary).toMatchObject({ merged: 0, skipped: 1 });
    expect(summary.records[0]).toMatchObject({
      prNumber: 56,
      state: "merged",
      detail: "the pull request was already merged",
    });
  });

  it("switches to an existing local branch instead of creating it", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("git rev-parse", reply(0));
    await runPublish(optionsWith(fake));
    expect(fake.calls.map(keyOf)).toContain("git switch temper/m1");
    expect(hasCall(fake, "git switch -c")).toBe(false);
  });

  it("records an error when the merge succeeds but the pull request still reads OPEN", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr view 101", reply(0, JSON.stringify({ state: "OPEN" })));
    const summary = await runPublish(optionsWith(fake));
    expect(summary).toMatchObject({ errored: 1, merged: 0 });
    expect(summary.records[0]).toMatchObject({ state: "error", prNumber: 101 });
    expect(summary.records[0]?.detail).toContain("pull request #101 is OPEN after merge");
  });
});

describe("runPublish: resuming", () => {
  it("replays a finished run without pushing, creating or merging again", async () => {
    await writeState([provenOutcome("1")]);
    await runPublish(optionsWith(new FakeExec()));
    const second = new FakeExec();
    const summary = await runPublish(optionsWith(second));
    expect(hasCall(second, "git push")).toBe(false);
    expect(hasCall(second, "gh pr create")).toBe(false);
    expect(hasCall(second, "gh pr merge")).toBe(false);
    expect(summary).toMatchObject({ merged: 1, stopReason: "finished" });
    expect(summary.records[0]).toMatchObject({ state: "merged", prNumber: 101 });
  });

  it("skips the commit when nothing is staged but still pushes and opens the pull request", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("git diff --cached --quiet", reply(0));
    const summary = await runPublish(optionsWith(fake));
    expect(hasCall(fake, "git commit")).toBe(false);
    expect(hasCall(fake, "git push origin temper/m1")).toBe(true);
    expect(hasCall(fake, "gh pr create")).toBe(true);
    expect(summary.records[0]).toMatchObject({ state: "merged" });
  });

  it("fails the mutant without pushing when the staged-check exits with an unexpected code", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("git diff --cached --quiet", reply(2, "", "index is locked"));
    const summary = await runPublish(optionsWith(fake));
    expect(summary.records[0]).toMatchObject({ state: "error" });
    expect(summary.records[0]?.detail).toContain("index is locked");
    expect(hasCall(fake, "git push")).toBe(false);
  });

  it("takes over an open step a crashed process left started and logs the takeover", async () => {
    await writeState([provenOutcome("1")]);
    await crashOpenStep("1");
    const fake = new FakeExec();
    const summary = await runPublish(optionsWith(fake));
    expect(summary).toMatchObject({ merged: 1 });
    expect(hasCall(fake, "git push origin temper/m1")).toBe(true);
    expect(readLog(join(fx.state, LOG)).some((line) => line.includes("taking over interrupted step open"))).toBe(true);
  });
});

describe("runPublish: errors", () => {
  it("records an error for a mutant whose push fails and still publishes the next one", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2"), provenOutcome("3")]);
    const fake = new FakeExec();
    fake.on("git push origin temper/m2", reply(1, "", "rejected"));
    const summary = await runPublish(optionsWith(fake));
    expect(summary).toMatchObject({ merged: 2, errored: 1, stopReason: "finished" });
    expect(summary.records.map((record) => [record.mutantId, record.state])).toEqual([
      ["1", "merged"],
      ["2", "error"],
      ["3", "merged"],
    ]);
    expect(summary.records[1]?.detail).toContain("rejected");
  });

  it("records an error when scout.json has no record of the mutant", async () => {
    await writeState([provenOutcome("1")], []);
    const fake = new FakeExec();
    const summary = await runPublish(optionsWith(fake));
    expect(summary.records[0]).toMatchObject({ state: "error", detail: "scout.json has no mutant 1" });
    expect(hasCall(fake, "git push")).toBe(false);
  });

  it.each([
    ["outside the allowed directory", "src/math.test.ts"],
    ["containing ..", "test/mutants/../../src/math.test.ts"],
  ])("stages nothing and records an error for a test file %s", async (_label, testFile) => {
    await writeState([provenOutcome("1", testFile)]);
    const fake = new FakeExec();
    const summary = await runPublish(optionsWith(fake));
    expect(summary.records[0]).toMatchObject({ state: "error" });
    expect(summary.records[0]?.detail).toContain("is not inside test/mutants");
    expect(hasCall(fake, "git add")).toBe(false);
    expect(hasCall(fake, "git commit")).toBe(false);
    expect(hasCall(fake, "git push")).toBe(false);
  });

  it.each([
    ["invalid JSON", "not json", "JSON"],
    ["a value that is not a list", "{}", "did not return a list"],
  ])("records an error when gh pr list returns %s", async (_label, stdout, expected) => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr list", reply(0, stdout));
    const summary = await runPublish(optionsWith(fake));
    expect(summary.records[0]).toMatchObject({ state: "error", prNumber: null });
    expect(summary.records[0]?.detail).toContain(expected);
    expect(hasCall(fake, "git push")).toBe(false);
  });
});

describe("runPublish: limits", () => {
  it("stops after maxPulls pull requests with stopReason max_pulls", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2"), provenOutcome("3")]);
    const summary = await runPublish(optionsWith(new FakeExec(), {}, { maxPulls: 2 }));
    expect(summary).toMatchObject({ stopReason: "max_pulls", merged: 2 });
    expect(summary.records.map((record) => record.mutantId)).toEqual(["1", "2"]);
  });

  it("lets options.maxPulls override config.publish.maxPulls", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2"), provenOutcome("3")]);
    const summary = await runPublish(optionsWith(new FakeExec(), { maxPulls: 1 }, { maxPulls: 3 }));
    expect(summary.stopReason).toBe("max_pulls");
    expect(summary.records).toHaveLength(1);
  });

  it("stops with stopReason aborted when the signal fires during the first pass", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2"), provenOutcome("3")]);
    const controller = new AbortController();
    const fake = new FakeExec();
    fake.on("git push origin temper/m1", () => {
      controller.abort();
      return reply(0);
    });
    const summary = await runPublish(optionsWith(fake, { signal: controller.signal }));
    expect(summary).toMatchObject({ stopReason: "aborted", merged: 0, records: [] });
    expect(hasCall(fake, "gh pr checks")).toBe(false);
    expect(fake.calls.filter((call) => call.command === "gh" && call.args[1] === "create")).toHaveLength(1);
  });

  it("records an error when the signal stops the gate before the required check finishes", async () => {
    await writeState([provenOutcome("1")]);
    const controller = new AbortController();
    const fake = new FakeExec();
    fake.on("gh pr checks", () => {
      controller.abort();
      return checks([[CHECK, "pending"]]);
    });
    const summary = await runPublish(optionsWith(fake, { signal: controller.signal }));
    expect(summary.records[0]).toMatchObject({
      state: "error",
      detail: "the run stopped before the required check finished",
    });
    expect(hasCall(fake, "gh pr merge")).toBe(false);
  });
});

describe("runPublish: records and logs", () => {
  it("writes pulls.json and one publisher log line per record", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2"), provenOutcome("3")]);
    const fake = new FakeExec();
    fake.on("git push origin temper/m2", reply(1, "", "rejected"));
    const summary = await runPublish(optionsWith(fake));
    const pulls: unknown = JSON.parse(await readFile(join(fx.state, PULLS), "utf8"));
    expect(pulls).toEqual({ runId: RUN, repo: REPO, records: summary.records });
    const lines = readLog(join(fx.state, LOG)).filter((line) => line.split(/\s+/)[1] === "publisher" && !line.endsWith(": opened"));
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("mutant 1 pull request #101");
    expect(lines[1]).toContain("mutant 2 pull request not opened");
    expect(lines[2]).toContain("mutant 3 pull request #103");
  });

  function openedLines(): string[] {
    return readLog(join(fx.state, LOG)).filter((line) => line.endsWith(": opened"));
  }

  it("logs one opened line per pull request it creates", async () => {
    await writeState([provenOutcome("1"), provenOutcome("2")]);
    await runPublish(optionsWith(new FakeExec()));
    const opened = openedLines();
    expect(opened).toHaveLength(2);
    expect(opened[0]).toContain("mutant 1 pull request #101 on temper/m1: opened");
    expect(opened[1]).toContain("mutant 2 pull request #102 on temper/m2: opened");
  });

  it("logs no opened line when an existing pull request is reused", async () => {
    await writeState([provenOutcome("1")]);
    const fake = new FakeExec();
    fake.on("gh pr list", reply(0, JSON.stringify([{ number: 55, url: pullUrl(55), state: "OPEN" }])));
    await runPublish(optionsWith(fake));
    expect(openedLines()).toHaveLength(0);
  });

  it("logs no new opened line when a second run replays the open step", async () => {
    await writeState([provenOutcome("1")]);
    await runPublish(optionsWith(new FakeExec()));
    expect(openedLines()).toHaveLength(1);
    await runPublish(optionsWith(new FakeExec()));
    expect(openedLines()).toHaveLength(1);
  });
});

describe("runPublish: retrying blocked pull requests", () => {
  function retryLines(): string[] {
    return readLog(join(fx.state, LOG)).filter((line) => line.includes(": retry "));
  }

  function checkCalls(fake: FakeExec): number {
    return fake.calls.filter((call) => call.command === "gh" && call.args[1] === "checks").length;
  }

  async function blockOnce(conclusion: "fail" | "timeout"): Promise<void> {
    await writeState([provenOutcome("1")]);
    const first = new FakeExec();
    first.on("gh pr checks", conclusion === "fail" ? checks([[CHECK, "fail"]]) : checks([["lint", "pass"]]));
    const summary = await runPublish(optionsWith(first));
    expect(summary.records[0]).toMatchObject({ state: conclusion === "fail" ? "gate_failed" : "gate_timeout" });
  }

  it("replays a blocked pull request without the option and does not check it again", async () => {
    await blockOnce("fail");
    const second = new FakeExec();
    const summary = await runPublish(optionsWith(second));
    expect(summary.records[0]).toMatchObject({ state: "gate_failed", prNumber: 101 });
    expect(summary).toMatchObject({ blocked: 1, merged: 0 });
    expect(checkCalls(second)).toBe(0);
    expect(hasCall(second, "gh pr merge")).toBe(false);
    expect(retryLines()).toHaveLength(0);
  });

  it("merges a gate_failed pull request whose check now passes and logs retry 1", async () => {
    await blockOnce("fail");
    const second = new FakeExec();
    const summary = await runPublish(optionsWith(second, { retryBlocked: true }));
    expect(summary).toMatchObject({ merged: 1, blocked: 0 });
    expect(summary.records[0]).toMatchObject({ state: "merged", prNumber: 101 });
    expect(second.calls.filter(isMerge)).toHaveLength(1);
    expect(second.merged.has(101)).toBe(true);
    expect(hasCall(second, "gh pr create")).toBe(false);
    expect(hasCall(second, "git push")).toBe(false);
    const lines = retryLines();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain("publisher");
    expect(lines[0]).toContain("mutant 1 pull request #101 on temper/m1: retry 1: merged");
  });

  it("replays the finished retry on a later run with the option", async () => {
    await blockOnce("fail");
    await runPublish(optionsWith(new FakeExec(), { retryBlocked: true }));
    const third = new FakeExec();
    const summary = await runPublish(optionsWith(third, { retryBlocked: true }));
    expect(summary.records[0]).toMatchObject({ state: "merged", prNumber: 101 });
    expect(checkCalls(third)).toBe(0);
    expect(hasCall(third, "gh pr merge")).toBe(false);
    expect(retryLines()).toHaveLength(1);
  });

  it("keeps a still failing pull request blocked on retry 1 and merges it on retry 2", async () => {
    await blockOnce("fail");
    const second = new FakeExec();
    second.on("gh pr checks", checks([[CHECK, "fail"]]));
    const stillFailing = await runPublish(optionsWith(second, { retryBlocked: true }));
    expect(stillFailing.records[0]).toMatchObject({ state: "gate_failed" });
    expect(stillFailing).toMatchObject({ blocked: 1, merged: 0 });
    expect(hasCall(second, "gh pr merge")).toBe(false);
    expect(retryLines()).toHaveLength(1);
    expect(retryLines()[0]).toContain("retry 1: gate_failed");
    const third = new FakeExec();
    const summary = await runPublish(optionsWith(third, { retryBlocked: true }));
    expect(summary).toMatchObject({ merged: 1, blocked: 0 });
    expect(checkCalls(third)).toBe(1);
    expect(third.calls.filter(isMerge)).toHaveLength(1);
    const lines = retryLines();
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("retry 2: merged");
  });

  it("retries a gate_timeout pull request the same way", async () => {
    await blockOnce("timeout");
    const second = new FakeExec();
    second.on("gh pr checks", checks([["lint", "pass"]]));
    const stillTimedOut = await runPublish(optionsWith(second, { retryBlocked: true }));
    expect(stillTimedOut.records[0]).toMatchObject({ state: "gate_timeout" });
    expect(retryLines()[0]).toContain("retry 1: gate_timeout");
    const third = new FakeExec();
    const summary = await runPublish(optionsWith(third, { retryBlocked: true }));
    expect(summary).toMatchObject({ merged: 1, blocked: 0 });
    expect(third.calls.filter(isMerge)).toHaveLength(1);
    expect(retryLines()).toHaveLength(2);
    expect(retryLines()[1]).toContain("retry 2: merged");
  });
});

describe("runPublish: local state", () => {
  it("removes the local test file and refreshes the base branch after a merge, in order", async () => {
    await writeState([provenOutcome("1")]);
    await mkdir(join(fx.repo, ALLOWED), { recursive: true });
    await writeFile(join(fx.repo, TEST_1), "test(\"x\", () => {});\n");
    const fake = new FakeExec();
    await runPublish(optionsWith(fake));
    expect(existsSync(join(fx.repo, TEST_1))).toBe(false);
    const keys = fake.calls.map(keyOf);
    const mergeAt = keys.indexOf("gh pr merge 101 -R acme/temper --squash --delete-branch");
    const viewAt = keys.indexOf("gh pr view 101 -R acme/temper --json state");
    const switchAt = keys.lastIndexOf("git switch main");
    const pullAt = keys.indexOf("git pull --ff-only origin main");
    expect(mergeAt).toBeGreaterThan(-1);
    expect(viewAt).toBeGreaterThan(mergeAt);
    expect(switchAt).toBeGreaterThan(viewAt);
    expect(pullAt).toBeGreaterThan(switchAt);
  });
});

const FORBIDDEN_FLAGS = ["--force", "-f", "--force-with-lease"];

function isPush(call: Call): boolean {
  return call.command === "git" && call.args[0] === "push";
}

function isMerge(call: Call): boolean {
  return call.command === "gh" && call.args[1] === "merge";
}

function isCheck(call: Call, prNumber: string | undefined): boolean {
  return call.command === "gh" && call.args[1] === "checks" && call.args[2] === prNumber;
}

function passedRequiredCheck(stdout: string): boolean {
  if (stdout === "") return false;
  const entries = JSON.parse(stdout) as Array<{ name: string; bucket: string }>;
  return entries.some((entry) => entry.name === CHECK && entry.bucket === "pass");
}

describe("runPublish: safety across every run", () => {
  it("never force-pushes, pushes only to origin and merges only after a passing check", () => {
    const calls = runs.flat();
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      for (const flag of FORBIDDEN_FLAGS) expect(call.args).not.toContain(flag);
      expect(call.args.some((arg) => arg.includes("+refs"))).toBe(false);
    }
    for (const call of calls.filter(isPush)) expect(call.args[1]).toBe("origin");
    for (const run of runs) {
      run.forEach((call, index) => {
        if (!isMerge(call)) return;
        const passed = run
          .slice(0, index)
          .some((earlier) => isCheck(earlier, call.args[2]) && passedRequiredCheck(earlier.stdout));
        expect(passed).toBe(true);
      });
    }
  });
});
