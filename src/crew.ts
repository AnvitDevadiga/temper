import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, posix, resolve } from "node:path";
import {
  FileOmegaDurableTaskJournalStore,
  planOmegaDurableTaskRecovery,
  runOmegaDurableTaskEpoch,
  type OmegaDurableTaskEpochReceipt,
  type OmegaDurableTaskEpochStepReceipt,
  type OmegaDurableTaskJournalStore,
  type OmegaDurableTaskStepDefinition,
} from "@future-agi/omega-core";
import type { TemperConfig } from "./config.js";
import type { Ledger } from "./ledger.js";
import { rankSurvivors } from "./mutants.js";
import { sleep as defaultSleep, type Sleep } from "./pacing.js";
import { judge as defaultJudge, recover, type JudgeRequest, type RefereeOptions } from "./referee.js";
import type { RunLog } from "./runlog.js";
import { revertStray } from "./stray.js";
import type { Mutant, Verdict } from "./types.js";
import { DOES_NOT_COMPILE } from "./verdict.js";
import { WriterUnavailableError, type Writer, type WriterRequest } from "./writer.js";

export type StopReason =
  | "finished"
  | "max_mutants"
  | "deadline"
  | "provider_unavailable"
  | "too_many_errors"
  | "aborted";

export type OutcomeState = "proven" | "gave_up" | "errored";

export interface MutantOutcome {
  mutantId: string;
  file: string;
  line: number;
  mutator: string;
  state: OutcomeState;
  attempts: number;
  reason: string;
  testFile: string | null;
  verdictKind: string | null;
}

export interface CrewSummary {
  runId: string;
  stopReason: StopReason;
  outcomes: MutantOutcome[];
  counts: { proven: number; gaveUp: number; errored: number; remaining: number };
  tokens: { input: number; output: number };
  replayedSteps: number;
  freshSteps: number;
  startedAt: string;
  endedAt: string;
}

export class CrewBusyError extends Error {}

export type WriteStepResult = {
  status: "written" | "no_file" | "equivalent" | "failed" | "unavailable";
  detail: string;
  sessionId: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
};

export type JudgeStepResult =
  | { kind: "skipped"; reason: string }
  | { kind: string; reason: string; testSha256: string | null; receiptSeq: number | null };

export type Decision =
  | { action: "proven" }
  | { action: "retry_attempt"; feedback: string }
  | { action: "gave_up"; reason: string }
  | { action: "wait_retry" }
  | { action: "errored"; reason: string };

type Terminal = Extract<Decision, { action: "proven" | "gave_up" | "errored" }>;

type JudgeFunction = (request: JudgeRequest, options: RefereeOptions) => Promise<Verdict>;

export interface CrewOptions {
  config: TemperConfig;
  writer: Writer;
  referee: RefereeOptions;
  ledger: Ledger;
  log: RunLog;
  runId: string;
  judge?: JudgeFunction;
  sleep?: Sleep;
  now?: () => Date;
  signal?: AbortSignal;
  claimLeaseMs?: number;
}

const LOCK_FILE = "crew.lock";
const JOURNAL_FILE = "crew-journal.json";
const SUMMARY_FILE = "crew-summary.json";
const SCOUT_FILE = "scout.json";
const WRITE_STEP = "write";
const JUDGE_STEP = "judge";
const EPOCH_STEP_IDS = [WRITE_STEP, JUDGE_STEP];
const DEFAULT_CLAIM_LEASE_MS = 3 * 3_600_000;
const FAILURE_LIMIT = 5;
const UNAVAILABLE_LIMIT = 2;
const HOUR_MS = 3_600_000;
const PACED_STATUSES: ReadonlySet<string> = new Set(["written", "failed", "no_file"]);

export function decide(
  write: WriteStepResult,
  judged: JudgeStepResult | null,
  attempt: number,
  maxAttempts: number,
): Decision {
  if (write.status === "equivalent") return { action: "gave_up", reason: write.detail };
  if (write.status === "unavailable") return { action: "wait_retry" };
  if (judged === null) return { action: "errored", reason: "judge step produced no result" };
  if (judged.kind === "proven") return { action: "proven" };
  if (judged.kind === "errored") return { action: "errored", reason: judged.reason };
  if (judged.kind === "inconclusive" && judged.reason === DOES_NOT_COMPILE) {
    return { action: "gave_up", reason: judged.reason };
  }
  const reason = write.status === "failed" ? write.detail : judged.reason;
  if (attempt < maxAttempts) return { action: "retry_attempt", feedback: reason };
  return { action: "gave_up", reason };
}

function safeName(text: string): string {
  return text.replace(/[^A-Za-z0-9_-]/g, "-");
}

export function testFileFor(allowedTestDir: string, mutant: Mutant): string {
  const base = safeName(posix.basename(mutant.file.replaceAll("\\", "/")));
  return posix.join(allowedTestDir.replaceAll("\\", "/"), `${base}-m${safeName(mutant.id)}.test.ts`);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function pidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid < 1) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function readLockPid(path: string): Promise<number | null> {
  try {
    return Number.parseInt(await readFile(path, "utf8"), 10);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function createLock(path: string): Promise<void> {
  try {
    await writeFile(path, String(process.pid), { flag: "wx" });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new CrewBusyError(`another crew run took ${path} first`);
    }
    throw error;
  }
}

async function acquireLock(path: string, log: RunLog): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const held = await readLockPid(path);
  if (held !== null && pidAlive(held)) throw new CrewBusyError(`crew run pid ${held} holds ${path}`);
  if (held !== null) {
    log.line("crew", `took over the lock left by dead pid ${held}`);
    await rm(path, { force: true });
  }
  await createLock(path);
}

async function readScoutMutants(stateDir: string): Promise<Mutant[]> {
  const path = join(stateDir, SCOUT_FILE);
  if (!existsSync(path)) throw new Error(`scout.json not found at ${path}; run temper scout first`);
  const parsed = JSON.parse(await readFile(path, "utf8")) as { mutants?: Mutant[] };
  if (!Array.isArray(parsed.mutants)) throw new Error(`${path} has no mutants list`);
  return parsed.mutants;
}

interface Stats {
  tokens: { input: number; output: number };
  replayedSteps: number;
  freshSteps: number;
  consecutiveUnavailable: number;
  consecutiveFailed: number;
}

interface Session {
  options: CrewOptions;
  journal: OmegaDurableTaskJournalStore;
  taskId: string;
  judge: JudgeFunction;
  sleep: Sleep;
  now: () => Date;
  deadlineMs: number | null;
  outcomes: MutantOutcome[];
  stats: Stats;
}

interface AttemptSpec {
  mutant: Mutant;
  testFile: string;
  attempt: number;
  feedback?: string;
}

interface EpochSpec extends AttemptSpec {
  epochId: string;
}

function createSession(options: CrewOptions): Session {
  const now = options.now ?? (() => new Date());
  const { maxHours } = options.config.crew;
  return {
    options,
    journal: new FileOmegaDurableTaskJournalStore(join(options.config.stateDir, JOURNAL_FILE)),
    taskId: `temper-${options.runId}`,
    judge: options.judge ?? defaultJudge,
    sleep: options.sleep ?? defaultSleep,
    now,
    deadlineMs: maxHours === null ? null : now().getTime() + maxHours * HOUR_MS,
    outcomes: [],
    stats: {
      tokens: { input: 0, output: 0 },
      replayedSteps: 0,
      freshSteps: 0,
      consecutiveUnavailable: 0,
      consecutiveFailed: 0,
    },
  };
}

function failureOf(error: unknown): WriteStepResult {
  const status = error instanceof WriterUnavailableError ? "unavailable" : "failed";
  return { status, detail: messageOf(error), sessionId: null, inputTokens: null, outputTokens: null };
}

async function revertAndLog(options: CrewOptions): Promise<void> {
  const reverted = await revertStray(options.config.repoDir, options.config.allowedTestDir);
  if (reverted.length > 0) options.log.line("crew", `reverted changes outside the test directory: ${reverted.join(", ")}`);
}

async function discardTest(options: CrewOptions, testFile: string): Promise<void> {
  await rm(resolve(options.config.repoDir, testFile), { force: true });
  await revertAndLog(options);
}

async function performWrite(session: Session, spec: EpochSpec): Promise<WriteStepResult> {
  const { config, writer, log } = session.options;
  try {
    await revertAndLog(session.options);
    const result = await writer.write({
      repoDir: config.repoDir,
      mutant: spec.mutant,
      testFile: spec.testFile,
      attempt: spec.attempt,
      ...(spec.feedback === undefined ? {} : { feedback: spec.feedback }),
    });
    const seconds = (result.durationMs / 1000).toFixed(1);
    log.line("writer", `[${spec.epochId}] ${result.status} ${spec.testFile} in ${seconds}s, tokens in ${result.inputTokens ?? 0} out ${result.outputTokens ?? 0}`);
    return {
      status: result.status,
      detail: result.detail,
      sessionId: result.sessionId,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    };
  } catch (error) {
    const failure = failureOf(error);
    log.line("writer", `[${spec.epochId}] ${failure.status}: ${failure.detail}`);
    return failure;
  }
}

function writeStep(session: Session, spec: EpochSpec): OmegaDurableTaskStepDefinition {
  return {
    stepId: WRITE_STEP,
    stepKind: "activity",
    handler: async () => ({ result: await performWrite(session, spec) }),
  };
}

function appendOnce(options: CrewOptions, verdict: Verdict): number {
  const { ledger, runId } = options;
  const existing = ledger
    .read()
    .find(
      (receipt) =>
        receipt.runId === runId &&
        receipt.verdict.mutantId === verdict.mutantId &&
        receipt.verdict.testSha256 === verdict.testSha256 &&
        receipt.verdict.kind === verdict.kind,
    );
  return existing === undefined ? ledger.append(verdict, runId).seq : existing.seq;
}

async function performJudge(session: Session, spec: EpochSpec, write: WriteStepResult): Promise<JudgeStepResult> {
  if (write.status !== "written") return { kind: "skipped", reason: write.detail };
  const { options } = session;
  try {
    const verdict = await session.judge(
      { repoDir: options.config.repoDir, mutant: spec.mutant, testFile: spec.testFile },
      options.referee,
    );
    const receiptSeq = appendOnce(options, verdict);
    options.log.line("referee", `[${spec.epochId}] ${verdict.kind} for ${spec.testFile} on mutant ${spec.mutant.id}: ${verdict.reason}`);
    if (verdict.kind !== "proven") await revertAndLog(options);
    return { kind: verdict.kind, reason: verdict.reason, testSha256: verdict.testSha256, receiptSeq };
  } catch (error) {
    return { kind: "errored", reason: messageOf(error), testSha256: null, receiptSeq: null };
  }
}

function judgeStep(session: Session, spec: EpochSpec): OmegaDurableTaskStepDefinition {
  return {
    stepId: JUDGE_STEP,
    stepKind: "activity",
    handler: async (context) => ({
      result: await performJudge(session, spec, context.priorResults[WRITE_STEP] as WriteStepResult),
    }),
  };
}

async function writeSummary(stateDir: string, summary: CrewSummary): Promise<void> {
  const path = join(stateDir, SUMMARY_FILE);
  const temp = `${path}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(summary, null, 2)}\n`);
  await rename(temp, path);
}

interface Evidence {
  verdictKind: string | null;
  detail: string;
}

interface Attempt extends Evidence {
  decision: Decision;
}

const STATE_OF: Record<Terminal["action"], OutcomeState> = { proven: "proven", gave_up: "gave_up", errored: "errored" };

function stepNamed(receipt: OmegaDurableTaskEpochReceipt, stepId: string): OmegaDurableTaskEpochStepReceipt | undefined {
  return receipt.steps.find((step) => step.stepId === stepId);
}

function writeOf(receipt: OmegaDurableTaskEpochReceipt): WriteStepResult {
  const step = stepNamed(receipt, WRITE_STEP);
  if (step?.result === undefined) {
    return {
      status: "failed",
      detail: step?.error ?? "write step produced no result",
      sessionId: null,
      inputTokens: null,
      outputTokens: null,
    };
  }
  return step.result as unknown as WriteStepResult;
}

function judgeOf(receipt: OmegaDurableTaskEpochReceipt): JudgeStepResult | null {
  const step = stepNamed(receipt, JUDGE_STEP);
  return step?.result === undefined ? null : (step.result as unknown as JudgeStepResult);
}

function isFreshWrite(receipt: OmegaDurableTaskEpochReceipt): boolean {
  const step = stepNamed(receipt, WRITE_STEP);
  return step !== undefined && !step.replayed;
}

function trackFreshWrite(stats: Stats, status: WriteStepResult["status"]): void {
  stats.consecutiveUnavailable = status === "unavailable" ? stats.consecutiveUnavailable + 1 : 0;
  stats.consecutiveFailed = status === "failed" ? stats.consecutiveFailed + 1 : 0;
}

function tally(stats: Stats, receipt: OmegaDurableTaskEpochReceipt, write: WriteStepResult): void {
  stats.tokens.input += write.inputTokens ?? 0;
  stats.tokens.output += write.outputTokens ?? 0;
  for (const step of receipt.steps) {
    if (step.replayed) stats.replayedSteps += 1;
    else stats.freshSteps += 1;
  }
  if (isFreshWrite(receipt)) trackFreshWrite(stats, write.status);
}

async function pace(session: Session, receipt: OmegaDurableTaskEpochReceipt, write: WriteStepResult): Promise<void> {
  const { pauseMs } = session.options.config.crew;
  if (pauseMs > 0 && isFreshWrite(receipt) && PACED_STATUSES.has(write.status)) await session.sleep(pauseMs);
}

function verdictKindOf(write: WriteStepResult, judged: JudgeStepResult | null): string | null {
  if (write.status === "equivalent") return "claimed_equivalent";
  return judged === null || judged.kind === "skipped" ? null : judged.kind;
}

async function unsafeStartedSteps(session: Session, epochId: string): Promise<string[]> {
  const plan = await planOmegaDurableTaskRecovery({
    taskId: session.taskId,
    epochId,
    journal: session.journal,
    expectedStepIds: EPOCH_STEP_IDS,
    staleAfterMs: 0,
  });
  return [...plan.unsafeStartedStepIds];
}

async function runEpoch(session: Session, epochId: string, spec: AttemptSpec): Promise<OmegaDurableTaskEpochReceipt> {
  const { options, taskId, journal } = session;
  const epoch: EpochSpec = { ...spec, epochId };
  const takeOverStepIds = await unsafeStartedSteps(session, epochId);
  if (takeOverStepIds.length > 0) {
    options.log.line("crew", `taking over interrupted step ${takeOverStepIds.join(", ")} of epoch ${epochId}`);
  }
  return runOmegaDurableTaskEpoch({
    taskId,
    epochId,
    steps: [writeStep(session, epoch), judgeStep(session, epoch)],
    journal,
    takeOverStepIds,
    claimLeaseMs: options.claimLeaseMs ?? DEFAULT_CLAIM_LEASE_MS,
  });
}

async function attemptOnce(session: Session, spec: AttemptSpec, retry: number): Promise<Attempt> {
  const { mutant } = spec;
  session.options.log.line(
    "crew",
    `attempt ${spec.attempt} started on mutant ${mutant.id}: ${mutant.file} line ${mutant.start.line}, ${mutant.mutator}`,
  );
  let receipt: OmegaDurableTaskEpochReceipt;
  try {
    receipt = await runEpoch(session, `${mutant.id}-a${spec.attempt}-r${retry}`, spec);
  } catch (error) {
    const reason = messageOf(error);
    session.options.log.line("crew", `epoch failed on mutant ${mutant.id}: ${reason}`);
    return { decision: { action: "errored", reason }, verdictKind: null, detail: reason };
  }
  const write = writeOf(receipt);
  const judged = judgeOf(receipt);
  tally(session.stats, receipt, write);
  await pace(session, receipt, write);
  const decision = decide(write, judged, spec.attempt, session.options.config.crew.maxAttempts);
  return { decision, verdictKind: verdictKindOf(write, judged), detail: judged?.reason ?? write.detail };
}

async function discardAndStop(session: Session, testFile: string, reason: StopReason): Promise<StopReason> {
  await discardTest(session.options, testFile);
  return reason;
}

async function settle(session: Session, spec: AttemptSpec, decision: Terminal, evidence: Evidence): Promise<MutantOutcome> {
  const { mutant, testFile, attempt } = spec;
  if (decision.action !== "proven") await discardTest(session.options, testFile);
  const reason = "reason" in decision ? decision.reason : evidence.detail;
  const state = STATE_OF[decision.action];
  session.options.log.line("crew", `${state} mutant ${mutant.id} after ${attempt} attempt(s): ${reason}`);
  return {
    mutantId: mutant.id,
    file: mutant.file,
    line: mutant.start.line,
    mutator: mutant.mutator,
    state,
    attempts: attempt,
    reason,
    testFile: decision.action === "proven" ? testFile : null,
    verdictKind: evidence.verdictKind,
  };
}

async function runMutant(session: Session, mutant: Mutant): Promise<MutantOutcome | StopReason> {
  const testFile = testFileFor(session.options.config.allowedTestDir, mutant);
  let spec: AttemptSpec = { mutant, testFile, attempt: 1 };
  let retry = 0;
  for (;;) {
    const { decision, ...evidence } = await attemptOnce(session, spec, retry);
    if (session.stats.consecutiveFailed >= FAILURE_LIMIT) return discardAndStop(session, testFile, "too_many_errors");
    if (decision.action === "wait_retry") {
      if (session.stats.consecutiveUnavailable >= UNAVAILABLE_LIMIT) {
        return discardAndStop(session, testFile, "provider_unavailable");
      }
      session.options.log.line("crew", `Tirion unavailable for mutant ${mutant.id}; retrying the same attempt`);
      retry += 1;
    } else if (decision.action === "retry_attempt") {
      spec = { ...spec, attempt: spec.attempt + 1, feedback: decision.feedback };
      retry = 0;
    } else {
      return settle(session, spec, decision, evidence);
    }
  }
}

function stopBefore(session: Session): StopReason | null {
  const { options, outcomes, deadlineMs, now } = session;
  if (options.signal?.aborted) return "aborted";
  if (deadlineMs !== null && now().getTime() >= deadlineMs) return "deadline";
  if (outcomes.length >= options.config.crew.maxMutants) return "max_mutants";
  return null;
}

async function workThrough(session: Session, work: Mutant[]): Promise<StopReason> {
  for (const mutant of work) {
    const stop = stopBefore(session);
    if (stop !== null) return stop;
    const result = await runMutant(session, mutant);
    if (typeof result === "string") return result;
    session.outcomes.push(result);
  }
  return "finished";
}

function countsOf(outcomes: MutantOutcome[], total: number): CrewSummary["counts"] {
  const count = (state: OutcomeState): number => outcomes.filter((outcome) => outcome.state === state).length;
  return { proven: count("proven"), gaveUp: count("gave_up"), errored: count("errored"), remaining: total - outcomes.length };
}

async function logRunKind(session: Session): Promise<void> {
  const { options, taskId, journal } = session;
  const resumed = (await journal.list({ taskId })).length > 0;
  options.log.line("crew", resumed ? `resumed run ${options.runId}` : `new run ${options.runId}`);
}

async function runLocked(session: Session, startedAt: string): Promise<CrewSummary> {
  const { options, stats } = session;
  const { config, log } = options;
  const restored = await recover(config.stateDir);
  log.line("crew", restored.length === 0 ? "no source file was left mutated" : `restored ${restored.join(", ")}`);
  await revertAndLog(options);
  const work = rankSurvivors(await readScoutMutants(config.stateDir));
  log.line("scout", `${work.length} surviving mutants in ranked order`);
  await logRunKind(session);
  const stopReason = await workThrough(session, work);
  log.line("crew", `stopped: ${stopReason}`);
  const summary: CrewSummary = {
    runId: options.runId,
    stopReason,
    outcomes: session.outcomes,
    counts: countsOf(session.outcomes, work.length),
    tokens: { input: stats.tokens.input, output: stats.tokens.output },
    replayedSteps: stats.replayedSteps,
    freshSteps: stats.freshSteps,
    startedAt,
    endedAt: session.now().toISOString(),
  };
  await writeSummary(config.stateDir, summary);
  return summary;
}

export async function runCrew(options: CrewOptions): Promise<CrewSummary> {
  const session = createSession(options);
  const startedAt = session.now().toISOString();
  const lockPath = join(options.config.stateDir, LOCK_FILE);
  await acquireLock(lockPath, options.log);
  try {
    return await runLocked(session, startedAt);
  } finally {
    await rm(lockPath, { force: true });
  }
}
