import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { FileOmegaDurableTaskJournalStore, runOmegaDurableTaskEpoch } from "@future-agi/omega-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CrewConfig, TemperConfig } from "../src/config.js";
import {
  CrewBusyError,
  decide,
  runCrew,
  testFileFor,
  type CrewOptions,
  type CrewSummary,
  type Decision,
  type JudgeStepResult,
  type WriteStepResult,
} from "../src/crew.js";
import { Ledger } from "../src/ledger.js";
import { readLog, RunLog } from "../src/runlog.js";
import type { Mutant, VerdictKind } from "../src/types.js";
import { DOES_NOT_COMPILE, issueVerdict } from "../src/verdict.js";
import { WriterUnavailableError, type Writer, type WriterRequest, type WriterResult } from "../src/writer.js";

type JudgeFunction = NonNullable<CrewOptions["judge"]>;
type WriteScript = (request: WriterRequest) => Promise<WriterResult>;
interface Step {
  kind: VerdictKind;
  reason: string;
}

interface Fixture {
  root: string;
  repo: string;
  state: string;
  ledgerPath: string;
}

const ALLOWED = "test/mutants";
const TASK = "temper-run-1";
const HOUR_MS = 3_600_000;
const START = new Date("2026-05-01T00:00:00.000Z");
const LOCK = "crew.lock";
const JOURNAL = "crew-journal.json";
const LOG = "crew.log";
const SCOUT = "scout.json";
const SUMMARY = "crew-summary.json";

let fx: Fixture;
let clock: Date;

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

const MUTANTS = [1, 2, 3, 4, 5].map(mutantOf);

function testPathOf(id: string): string {
  return `${ALLOWED}/math-ts-m${id}.test.ts`;
}

function git(args: string[]): void {
  execFileSync("git", args, { cwd: fx.repo, stdio: "pipe" });
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function resultOf(status: WriterResult["status"], request: WriterRequest, detail: string): WriterResult {
  return { status, testFile: request.testFile, sessionId: null, inputTokens: 10, outputTokens: 5, durationMs: 1000, detail };
}

async function writeTest(request: WriterRequest): Promise<WriterResult> {
  const path = join(fx.repo, request.testFile);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `test("mutant ${request.mutant.id} attempt ${request.attempt}", () => {});\n`);
  return resultOf("written", request, `wrote ${request.testFile}`);
}

interface Recording {
  writer: Writer;
  calls: WriterRequest[];
}

function recordingWriter(script: WriteScript = writeTest): Recording {
  const calls: WriterRequest[] = [];
  return {
    calls,
    writer: {
      write: (request) => {
        calls.push(request);
        return script(request);
      },
    },
  };
}

function callsOf(calls: WriterRequest[], id: string): WriterRequest[] {
  return calls.filter((call) => call.mutant.id === id);
}

function outcomeOf(summary: CrewSummary, id: string) {
  const outcome = summary.outcomes.find((item) => item.mutantId === id);
  if (outcome === undefined) throw new Error(`no outcome for mutant ${id}`);
  return outcome;
}

type Plan = Partial<Record<string, Step[]>>;

function judgeWith(plan: Plan = {}): JudgeFunction {
  const used = new Map<string, number>();
  return async (request) => {
    const id = request.mutant.id;
    const index = used.get(id) ?? 0;
    used.set(id, index + 1);
    const step = plan[id]?.[index] ?? { kind: "proven", reason: "proven" };
    const testSha256 = sha256(await readFile(join(fx.repo, request.testFile), "utf8"));
    return issueVerdict({
      kind: step.kind,
      reason: step.reason,
      mutantId: id,
      mutantFile: request.mutant.file,
      mutantLine: request.mutant.start.line,
      mutator: request.mutant.mutator,
      testFile: request.testFile,
      testSha256,
      killedBy: [],
      onOriginal: null,
      onMutant: null,
      startedAt: START.toISOString(),
      durationMs: 1,
    });
  };
}

function crewConfig(crew: Partial<CrewConfig> = {}): TemperConfig {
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
      ...crew,
    },
    publish: null,
  };
}

function optionsWith(overrides: Partial<CrewOptions> = {}, crew: Partial<CrewConfig> = {}): CrewOptions {
  return {
    config: crewConfig(crew),
    writer: recordingWriter().writer,
    referee: {
      runner: {
        run: async () => {
          throw new Error("the real test runner must not run in crew tests");
        },
      },
      stateDir: fx.state,
      allowedTestDir: ALLOWED,
      env: {},
      checks: [],
      format: null,
      timeoutMs: 1000,
    },
    ledger: new Ledger(fx.ledgerPath),
    log: new RunLog(join(fx.state, LOG)),
    runId: "run-1",
    judge: judgeWith(),
    sleep: async () => {},
    now: () => clock,
    ...overrides,
  };
}

async function crashDuringWrite(mutantId: string): Promise<void> {
  const journal = new FileOmegaDurableTaskJournalStore(join(fx.state, JOURNAL));
  let started!: () => void;
  const reached = new Promise<void>((resolve) => {
    started = resolve;
  });
  void runOmegaDurableTaskEpoch({
    taskId: TASK,
    epochId: `${mutantId}-a1-r0`,
    steps: [
      {
        stepId: "write",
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
  const root = await mkdtemp(join(tmpdir(), "temper-crew-"));
  fx = { root, repo: join(root, "repo"), state: join(root, "state"), ledgerPath: join(root, "state", "ledger.jsonl") };
  await mkdir(join(fx.repo, "src"), { recursive: true });
  await mkdir(fx.state, { recursive: true });
  git(["init", "-q"]);
  git(["config", "user.name", "Temper Test"]);
  git(["config", "user.email", "temper@example.com"]);
  git(["config", "commit.gpgsign", "false"]);
  await writeFile(join(fx.repo, "package.json"), "{}");
  await writeFile(join(fx.repo, "src", "math.ts"), "export const add = (a: number, b: number) => a + b;\n");
  git(["add", "-A"]);
  git(["commit", "-q", "-m", "initial"]);
  await writeFile(join(fx.state, SCOUT), JSON.stringify({ mutants: MUTANTS }));
  clock = START;
});

afterEach(async () => {
  await rm(fx.root, { recursive: true, force: true });
});

describe("runCrew: outcomes", () => {
  it("proves every survivor, writes one receipt each and keeps the ledger chain valid", async () => {
    const summary = await runCrew(optionsWith());
    expect(summary).toMatchObject({
      runId: "run-1",
      stopReason: "finished",
      counts: { proven: 5, gaveUp: 0, errored: 0, remaining: 0 },
      tokens: { input: 50, output: 25 },
    });
    expect(summary.outcomes.map((o) => [o.mutantId, o.state, o.attempts, o.testFile])).toEqual(
      MUTANTS.map((m) => [m.id, "proven", 1, testPathOf(m.id)]),
    );
    const ledger = new Ledger(fx.ledgerPath);
    expect(ledger.read().map((r) => r.verdict.mutantId)).toEqual(["1", "2", "3", "4", "5"]);
    expect(ledger.verify()).toEqual({ ok: true, count: 5 });
    expect(JSON.parse(await readFile(join(fx.state, SUMMARY), "utf8"))).toEqual(summary);
  });

  it("retries a not_killing mutant and proves it on attempt 2 with the first verdict as feedback", async () => {
    const { writer, calls } = recordingWriter();
    const summary = await runCrew(
      optionsWith({ writer, judge: judgeWith({ "1": [{ kind: "not_killing", reason: "passes on the mutant" }] }) }),
    );
    expect(callsOf(calls, "1").map((c) => [c.attempt, c.feedback])).toEqual([
      [1, undefined],
      [2, "passes on the mutant"],
    ]);
    expect(calls).toHaveLength(6);
    expect(outcomeOf(summary, "1")).toMatchObject({ state: "proven", attempts: 2, verdictKind: "proven" });
    expect(new Ledger(fx.ledgerPath).read()).toHaveLength(6);
  });

  it("gives up after maxAttempts, deletes the test file and reverts a stray file outside the test directory", async () => {
    const script: WriteScript = async (request) => {
      if (request.mutant.id !== "2") return writeTest(request);
      await writeTest(request);
      await writeFile(join(fx.repo, "src", "stray.ts"), "export {};\n");
      return resultOf("written", request, "wrote a test and a stray file");
    };
    const { writer } = recordingWriter(script);
    const judge = judgeWith({
      "2": [
        { kind: "not_killing", reason: "first verdict" },
        { kind: "not_killing", reason: "second verdict" },
      ],
    });
    const summary = await runCrew(optionsWith({ writer, judge }));
    expect(outcomeOf(summary, "2")).toMatchObject({
      state: "gave_up",
      attempts: 2,
      reason: "second verdict",
      testFile: null,
      verdictKind: "not_killing",
    });
    expect(summary.counts).toMatchObject({ proven: 4, gaveUp: 1 });
    expect(existsSync(join(fx.repo, testPathOf("2")))).toBe(false);
    expect(existsSync(join(fx.repo, "src", "stray.ts"))).toBe(false);
    expect(readLog(join(fx.state, LOG)).some((line) => line.includes("reverted changes outside the test directory: src/stray.ts"))).toBe(true);
  });

  it("treats a missing test file as no_file and a thrown writer error as failed, feeding each back on retry", async () => {
    const { writer, calls } = recordingWriter(async (request) => {
      if (request.mutant.id === "1") return resultOf("no_file", request, "no file written");
      if (request.mutant.id === "2" && request.attempt === 1) throw new Error("tool crashed");
      return writeTest(request);
    });
    const summary = await runCrew(optionsWith({ writer }));
    expect(outcomeOf(summary, "1")).toMatchObject({ state: "gave_up", attempts: 2, reason: "no file written", testFile: null });
    expect(callsOf(calls, "2").map((c) => c.feedback)).toEqual([undefined, "tool crashed"]);
    expect(outcomeOf(summary, "2")).toMatchObject({ state: "proven", attempts: 2 });
    expect(summary.counts).toMatchObject({ proven: 4, gaveUp: 1 });
  });

  it("gives up without retrying a writer that reports an equivalent mutant", async () => {
    const { writer, calls } = recordingWriter(async (request) =>
      request.mutant.id === "5" ? resultOf("equivalent", request, "same result on every input") : writeTest(request),
    );
    const summary = await runCrew(optionsWith({ writer }));
    expect(outcomeOf(summary, "5")).toMatchObject({
      state: "gave_up",
      attempts: 1,
      reason: "same result on every input",
      verdictKind: "claimed_equivalent",
    });
    expect(callsOf(calls, "5")).toHaveLength(1);
  });

  it("records a judge that throws as errored and discards its test file", async () => {
    const base = judgeWith();
    const judge: JudgeFunction = async (request, options) => {
      if (request.mutant.id === "4") throw new Error("referee crashed");
      return base(request, options);
    };
    const summary = await runCrew(optionsWith({ judge }));
    expect(outcomeOf(summary, "4")).toMatchObject({ state: "errored", attempts: 1, reason: "referee crashed", testFile: null });
    expect(existsSync(join(fx.repo, testPathOf("4")))).toBe(false);
  });

  it("stops with too_many_errors after five failed writes in a row", async () => {
    const { writer, calls } = recordingWriter(async () => {
      throw new Error("tool down");
    });
    const summary = await runCrew(optionsWith({ writer }));
    expect(summary.stopReason).toBe("too_many_errors");
    expect(summary.outcomes.map((o) => [o.mutantId, o.state, o.attempts])).toEqual([
      ["1", "gave_up", 2],
      ["2", "gave_up", 2],
    ]);
    expect(calls).toHaveLength(5);
    expect(summary.counts).toEqual({ proven: 0, gaveUp: 2, errored: 0, remaining: 3 });
  });
});

describe("decide", () => {
  const write = (status: WriteStepResult["status"], detail = "write detail"): WriteStepResult => ({
    status,
    detail,
    sessionId: null,
    inputTokens: null,
    outputTokens: null,
  });
  const judged = (kind: string, reason = "judge reason"): JudgeStepResult =>
    kind === "skipped" ? { kind, reason } : { kind, reason, testSha256: "abc", receiptSeq: 1 };

  const rows: Array<[string, WriteStepResult, JudgeStepResult | null, number, Decision]> = [
    ["equivalent write gives up with the writer's reason", write("equivalent"), null, 1, { action: "gave_up", reason: "write detail" }],
    ["unavailable write waits and retries", write("unavailable"), null, 1, { action: "wait_retry" }],
    ["missing judge result is errored", write("written"), null, 1, { action: "errored", reason: "judge step produced no result" }],
    ["proven verdict is proven", write("written"), judged("proven"), 1, { action: "proven" }],
    ["errored verdict is errored", write("written"), judged("errored", "boom"), 1, { action: "errored", reason: "boom" }],
    ["failed write retries with its detail", write("failed"), judged("skipped", "write detail"), 1, { action: "retry_attempt", feedback: "write detail" }],
    ["failed write on the last attempt gives up", write("failed"), judged("skipped", "write detail"), 2, { action: "gave_up", reason: "write detail" }],
    ["no_file write retries with the skip reason", write("no_file"), judged("skipped", "no file"), 1, { action: "retry_attempt", feedback: "no file" }],
    ["not_killing verdict retries with its reason", write("written"), judged("not_killing", "passes"), 1, { action: "retry_attempt", feedback: "passes" }],
    ["broken_test verdict on the last attempt gives up", write("written"), judged("broken_test", "fails"), 2, { action: "gave_up", reason: "fails" }],
    ["inconclusive verdict retries with its reason", write("written"), judged("inconclusive", "timeout"), 1, { action: "retry_attempt", feedback: "timeout" }],
    ["inconclusive verdict that does not compile gives up at once", write("written"), judged("inconclusive", DOES_NOT_COMPILE), 1, { action: "gave_up", reason: DOES_NOT_COMPILE }],
  ];

  it.each(rows)("%s", (_label, w, j, attempt, expected) => {
    expect(decide(w, j, attempt, 2)).toEqual(expected);
  });
});

describe("runCrew: resuming", () => {
  it("replays finished steps after a provider limit and resumes at the unavailable mutant", async () => {
    const first = recordingWriter(async (request) => {
      if (request.mutant.id === "3") throw new WriterUnavailableError("usage limit reached");
      return writeTest(request);
    });
    const stopped = await runCrew(optionsWith({ writer: first.writer }));
    expect(stopped.stopReason).toBe("provider_unavailable");
    expect(stopped.outcomes.map((o) => o.mutantId)).toEqual(["1", "2"]);
    expect(stopped.counts.remaining).toBe(3);
    expect(callsOf(first.calls, "3")).toHaveLength(2);

    const second = recordingWriter();
    const resumed = await runCrew(optionsWith({ writer: second.writer }));
    expect(resumed.stopReason).toBe("finished");
    expect(resumed.counts).toMatchObject({ proven: 5, remaining: 0 });
    expect(second.calls.map((c) => c.mutant.id)).toEqual(["3", "4", "5"]);
    expect(resumed.replayedSteps).toBeGreaterThan(0);
  });

  it("takes over a write step a crash left started and writes only that mutant again", async () => {
    await runCrew(optionsWith({}, { maxMutants: 2 }));
    await crashDuringWrite("3");

    const { writer, calls } = recordingWriter();
    const summary = await runCrew(optionsWith({ writer }));
    expect(summary.stopReason).toBe("finished");
    expect(calls.map((c) => c.mutant.id)).toEqual(["3", "4", "5"]);
    expect(summary.counts).toMatchObject({ proven: 5, remaining: 0 });
    expect(summary.replayedSteps).toBeGreaterThan(0);
  });

  it("does not append a second receipt when a judge step re-runs for a verdict already on the ledger", async () => {
    const request = { repoDir: fx.repo, mutant: mutantOf(1), testFile: testPathOf("1"), attempt: 1 };
    await writeTest(request);
    const verdict = await judgeWith()(request, optionsWith().referee);
    new Ledger(fx.ledgerPath).append(verdict, "run-1");

    const written: WriteStepResult = {
      status: "written",
      detail: `wrote ${testPathOf("1")}`,
      sessionId: null,
      inputTokens: 10,
      outputTokens: 5,
    };
    let started!: () => void;
    const reached = new Promise<void>((resolve) => {
      started = resolve;
    });
    void runOmegaDurableTaskEpoch({
      taskId: TASK,
      epochId: "1-a1-r0",
      steps: [
        { stepId: "write", stepKind: "activity", handler: () => ({ result: written }) },
        {
          stepId: "judge",
          stepKind: "activity",
          handler: () => {
            started();
            return new Promise<never>(() => {});
          },
        },
      ],
      journal: new FileOmegaDurableTaskJournalStore(join(fx.state, JOURNAL)),
    });
    await reached;

    const { writer, calls } = recordingWriter();
    const summary = await runCrew(optionsWith({ writer }));
    expect(summary.counts.proven).toBe(5);
    expect(callsOf(calls, "1")).toHaveLength(0);
    const receipts = new Ledger(fx.ledgerPath).read();
    expect(receipts).toHaveLength(5);
    expect(receipts.filter((r) => r.verdict.mutantId === "1")).toHaveLength(1);
    expect(new Ledger(fx.ledgerPath).verify()).toEqual({ ok: true, count: 5 });
  });

  it("does not repeat a fully finished run and paces only fresh writes", async () => {
    const sleeps: number[] = [];
    const options = () =>
      optionsWith(
        {
          sleep: async (ms) => {
            sleeps.push(ms);
          },
        },
        { pauseMs: 7 },
      );
    await runCrew(options());
    expect(sleeps).toEqual([7, 7, 7, 7, 7]);

    const second = await runCrew(options());
    expect(sleeps).toHaveLength(5);
    expect(second).toMatchObject({ freshSteps: 0, replayedSteps: 10 });
  });
});

describe("runCrew: locking", () => {
  it("refuses a second run while the first holds the lock", async () => {
    let reached!: () => void;
    const inWriter = new Promise<void>((resolve) => {
      reached = resolve;
    });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { writer } = recordingWriter(async (request) => {
      reached();
      await gate;
      return writeTest(request);
    });
    const first = runCrew(optionsWith({ writer }));
    await inWriter;
    await expect(runCrew(optionsWith())).rejects.toBeInstanceOf(CrewBusyError);
    expect(existsSync(join(fx.state, LOCK))).toBe(true);
    release();
    await first;
    expect(existsSync(join(fx.state, LOCK))).toBe(false);
  });

  it("takes over a lock held by a dead process and removes the lock afterwards", async () => {
    await writeFile(join(fx.state, LOCK), "999999");
    const summary = await runCrew(optionsWith());
    expect(summary.stopReason).toBe("finished");
    expect(existsSync(join(fx.state, LOCK))).toBe(false);
    expect(readLog(join(fx.state, LOG)).some((line) => line.includes("dead pid 999999"))).toBe(true);
  });

  it("removes the lock when the run throws", async () => {
    await rm(join(fx.state, SCOUT));
    await expect(runCrew(optionsWith())).rejects.toThrow("scout.json not found");
    expect(existsSync(join(fx.state, LOCK))).toBe(false);
  });
});

describe("runCrew: stop conditions", () => {
  it("stops before the next mutant once the injected clock passes the deadline", async () => {
    const { writer } = recordingWriter(async (request) => {
      if (request.mutant.id === "1") clock = new Date(clock.getTime() + 2 * HOUR_MS);
      return writeTest(request);
    });
    const summary = await runCrew(optionsWith({ writer }, { maxHours: 1 }));
    expect(summary.stopReason).toBe("deadline");
    expect(summary.outcomes.map((o) => o.mutantId)).toEqual(["1"]);
    expect(summary.counts.remaining).toBe(4);
  });

  it("stops after maxMutants settled mutants", async () => {
    const summary = await runCrew(optionsWith({}, { maxMutants: 2 }));
    expect(summary.stopReason).toBe("max_mutants");
    expect(summary.outcomes.map((o) => o.mutantId)).toEqual(["1", "2"]);
    expect(summary.counts.remaining).toBe(3);
  });

  it("stops when the abort signal fires during a mutant", async () => {
    const controller = new AbortController();
    const { writer } = recordingWriter(async (request) => {
      if (request.mutant.id === "1") controller.abort();
      return writeTest(request);
    });
    const summary = await runCrew(optionsWith({ writer, signal: controller.signal }));
    expect(summary.stopReason).toBe("aborted");
    expect(summary.outcomes.map((o) => o.mutantId)).toEqual(["1"]);
  });
});

describe("runCrew: run log", () => {
  it("writes a timestamped line for each of the crew, scout, writer and referee roles", async () => {
    await runCrew(optionsWith());
    const lines = readLog(join(fx.state, LOG));
    expect(lines.every((line) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z /.test(line))).toBe(true);
    for (const role of ["crew", "scout", "writer", "referee"]) {
      expect(lines.some((line) => line.split(/\s+/)[1] === role)).toBe(true);
    }
  });

  it("logs a new run on the first pass and a resumed run on the second", async () => {
    await runCrew(optionsWith());
    expect(readLog(join(fx.state, LOG)).some((line) => line.includes("new run run-1"))).toBe(true);
    await runCrew(optionsWith());
    expect(readLog(join(fx.state, LOG)).some((line) => line.includes("resumed run run-1"))).toBe(true);
  });

  it("logs the takeover of a write step a crash left started", async () => {
    await runCrew(optionsWith({}, { maxMutants: 2 }));
    await crashDuringWrite("3");
    await runCrew(optionsWith());
    expect(readLog(join(fx.state, LOG)).some((line) => line.includes("taking over interrupted step"))).toBe(true);
  });
});

describe("testFileFor", () => {
  it.each([
    ["src/lib/my.util.ts", "12:3#x", "test/mutants/my-util-ts-m12-3-x.test.ts"],
    ["src\\win\\a b.ts", "7", "test/mutants/a-b-ts-m7.test.ts"],
    ["src/math.ts", "1", "test/mutants/math-ts-m1.test.ts"],
  ])("names the test for mutant %s in file %s", (file, id, expected) => {
    expect(testFileFor(ALLOWED, { ...mutantOf(1), file, id })).toBe(expected);
  });

  it("normalises the allowed directory", () => {
    expect(posix.normalize(testFileFor("test\\mutants", mutantOf(1)))).toBe("test/mutants/math-ts-m1.test.ts");
  });
});
