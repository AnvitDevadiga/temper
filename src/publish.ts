import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import {
  FileOmegaDurableTaskJournalStore,
  planOmegaDurableTaskRecovery,
  runOmegaDurableTaskEpoch,
  type OmegaDurableTaskEpochReceipt,
  type OmegaDurableTaskJournalStore,
  type OmegaDurableTaskStepDefinition,
} from "@future-agi/omega-core";
import type { CrewSummary, MutantOutcome } from "./crew.js";
import type { PublishConfig, TemperConfig } from "./config.js";
import { runCommand, type ExecResult } from "./exec.js";
import type { Ledger } from "./ledger.js";
import { sleep as defaultSleep, type Sleep } from "./pacing.js";
import type { RunLog } from "./runlog.js";
import type { Mutant, Receipt } from "./types.js";

export interface PublishOptions {
  config: TemperConfig;
  log: RunLog;
  ledger: Ledger;
  runId: string;
  exec?: (command: string, args: string[], cwd: string) => Promise<ExecResult>;
  sleep?: Sleep;
  now?: () => Date;
  signal?: AbortSignal;
  maxPulls?: number;
  retryBlocked?: boolean;
}

export type PullState = "merged" | "open_gate_passed" | "gate_failed" | "gate_timeout" | "error";

export interface PullRecord {
  mutantId: string;
  testFile: string;
  branch: string;
  prNumber: number | null;
  url: string | null;
  state: PullState;
  detail: string;
  receiptSeq: number | null;
}

export interface PublishSummary {
  records: PullRecord[];
  merged: number;
  blocked: number;
  errored: number;
  skipped: number;
  stopReason: "finished" | "max_pulls" | "aborted";
}

type StopReason = PublishSummary["stopReason"];
type Runner = (command: string, args: string[]) => Promise<ExecResult>;
type ProvenOutcome = MutantOutcome & { testFile: string };
type GateConclusion = "pass" | "fail" | "timeout" | "aborted" | "skipped";

interface WorkItem {
  outcome: ProvenOutcome;
  mutant: Mutant | undefined;
}

interface PullRef {
  number: number;
  url: string;
}

interface PullListing extends PullRef {
  state: string;
}

interface CheckEntry {
  name: string;
  bucket: string;
}

type OpenResult = {
  ok: boolean;
  prNumber: number | null;
  url: string | null;
  branch: string;
  merged: boolean;
  error: string | null;
};

type GateResult = {
  ok: boolean;
  conclusion: GateConclusion | null;
  error: string | null;
};

type MergeResult = {
  ok: boolean;
  merged: boolean;
  error: string | null;
};

interface StepResults {
  open?: OpenResult;
  gate?: GateResult;
  merge?: MergeResult;
}

interface Settlement {
  state: PullState;
  detail: string;
}

interface Settled {
  record: PullRecord;
  skipped: boolean;
}

interface Batch {
  records: PullRecord[];
  skipped: number;
  stopReason: StopReason;
}

interface RunContext {
  options: PublishOptions;
  publish: PublishConfig;
  run: Runner;
  journal: OmegaDurableTaskJournalStore;
  sleep: Sleep;
  now: () => Date;
  stateDir: string;
  taskId: string;
  maxPulls: number;
}

const CREW_SUMMARY_FILE = "crew-summary.json";
const SCOUT_FILE = "scout.json";
const PULLS_FILE = "pulls.json";
const JOURNAL_FILE = "publish-journal.json";
const OPEN_STEP = "open";
const GATE_STEP = "gate";
const MERGE_STEP = "merge";
const STEP_IDS = [OPEN_STEP, GATE_STEP, MERGE_STEP];
const COMMAND_TIMEOUT_MS = 10 * 60_000;
const LEASE_SLACK_MS = 10 * 60_000;
const MINUTE_MS = 60_000;
const NO_MERGE: MergeResult = { ok: true, merged: false, error: null };
const MAX_RETRY_EPOCHS = 20;

export async function runPublish(options: PublishOptions): Promise<PublishSummary> {
  const ctx = await prepareRun(options);
  const items = await readWorkList(ctx.stateDir);
  return summarize(await publishAll(ctx, items));
}

async function prepareRun(options: PublishOptions): Promise<RunContext> {
  const publish = requirePublish(options.config);
  const repoDir = options.config.repoDir;
  const exec = options.exec ?? defaultExec;
  const run: Runner = (command, args) => exec(command, args, repoDir);
  await assertOrigin(run, publish.repo);
  await assertGhAuth(run);
  const stateDir = options.config.stateDir;
  return {
    options,
    publish,
    run,
    journal: new FileOmegaDurableTaskJournalStore(join(stateDir, JOURNAL_FILE)),
    sleep: options.sleep ?? defaultSleep,
    now: options.now ?? (() => new Date()),
    stateDir,
    taskId: `temper-publish-${options.runId}`,
    maxPulls: options.maxPulls ?? publish.maxPulls,
  };
}

function defaultExec(command: string, args: string[], cwd: string): Promise<ExecResult> {
  return runCommand({ command, args, cwd, timeoutMs: COMMAND_TIMEOUT_MS });
}

function requirePublish(config: TemperConfig): PublishConfig {
  if (config.publish === null) throw new Error("publish is not configured; add a publish section to the config");
  return config.publish;
}

async function assertOrigin(run: Runner, repo: string): Promise<void> {
  const result = await run("git", ["remote", "get-url", "origin"]);
  const pattern = new RegExp(`github\\.com[:/]${repo.replace(/\./g, "\\.")}(\\.git)?$`, "i");
  if (!succeeded(result) || !pattern.test(result.stdout.trim())) throw new Error(`origin is not ${repo}`);
}

async function assertGhAuth(run: Runner): Promise<void> {
  const result = await run("gh", ["auth", "status"]);
  if (!succeeded(result)) throw new Error("gh is not authenticated; run gh auth login");
}

async function readWorkList(stateDir: string): Promise<WorkItem[]> {
  const summary = await readJson<CrewSummary>(join(stateDir, CREW_SUMMARY_FILE));
  const scout = await readJson<{ mutants?: Mutant[] }>(join(stateDir, SCOUT_FILE));
  const mutants = new Map<string, Mutant>((scout.mutants ?? []).map((mutant): [string, Mutant] => [mutant.id, mutant]));
  return summary.outcomes.filter(isProven).map((outcome) => ({ outcome, mutant: mutants.get(outcome.mutantId) }));
}

async function readJson<T>(path: string): Promise<T> {
  if (!existsSync(path)) throw new Error(`${path} not found; run temper crew and temper scout first`);
  return JSON.parse(await readFile(path, "utf8")) as T;
}

function isProven(outcome: MutantOutcome): outcome is ProvenOutcome {
  return outcome.state === "proven" && outcome.testFile !== null;
}

interface Opened {
  item: WorkItem;
  receipt: Receipt | undefined;
  open: OpenResult;
}

function isAborted(ctx: RunContext): boolean {
  return ctx.options.signal?.aborted === true;
}

async function publishAll(ctx: RunContext, items: WorkItem[]): Promise<Batch> {
  const selected = items.slice(0, ctx.maxPulls);
  const limit: StopReason = items.length > selected.length ? "max_pulls" : "finished";
  const opened = await openAll(ctx, selected);
  const records: PullRecord[] = [];
  let skipped = 0;
  for (const entry of opened) {
    if (isAborted(ctx)) return { records, skipped, stopReason: "aborted" };
    const settled = await finishOne(ctx, entry);
    records.push(settled.record);
    if (settled.skipped) skipped += 1;
    logRecord(ctx, settled.record);
    await writePulls(ctx, records);
  }
  const stopReason: StopReason = opened.length < selected.length ? "aborted" : limit;
  return { records, skipped, stopReason };
}

async function openAll(ctx: RunContext, items: WorkItem[]): Promise<Opened[]> {
  const opened: Opened[] = [];
  for (const item of items) {
    if (isAborted(ctx)) break;
    opened.push(await openOne(ctx, item));
  }
  return opened;
}

function summarize(batch: Batch): PublishSummary {
  const count = (state: PullState): number => batch.records.filter((record) => record.state === state).length;
  return {
    records: batch.records,
    merged: count("merged") - batch.skipped,
    blocked: count("gate_failed") + count("gate_timeout"),
    errored: count("error"),
    skipped: batch.skipped,
    stopReason: batch.stopReason,
  };
}

function logRecord(ctx: RunContext, record: PullRecord): void {
  const pull = record.prNumber === null ? "pull request not opened" : `pull request #${record.prNumber}`;
  ctx.options.log.line("publisher", `mutant ${record.mutantId} ${pull} on ${record.branch}: ${record.state}, ${record.detail}`);
}

async function writePulls(ctx: RunContext, records: PullRecord[]): Promise<void> {
  const path = join(ctx.stateDir, PULLS_FILE);
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  const body = { runId: ctx.options.runId, repo: ctx.publish.repo, records };
  await writeFile(temp, `${JSON.stringify(body, null, 2)}\n`);
  await rename(temp, path);
}

function baseOf(entry: Opened): Omit<PullRecord, "prNumber" | "url" | "state" | "detail"> {
  const { mutantId, testFile } = entry.item.outcome;
  return { mutantId, testFile, branch: entry.open.branch, receiptSeq: entry.receipt?.seq ?? null };
}

async function openOne(ctx: RunContext, item: WorkItem): Promise<Opened> {
  const { mutantId } = item.outcome;
  const receipt = latestReceipt(ctx.options, mutantId);
  const branch = branchOf(ctx.publish.branchPrefix, mutantId);
  try {
    const epoch = await runEpochOf(ctx, `m${mutantId}-open`, [OPEN_STEP], [openStep(ctx, item, receipt)]);
    return { item, receipt, open: resultsOf(epoch).open ?? openFailure(branch, "the open step did not finish") };
  } catch (error) {
    return { item, receipt, open: openFailure(branch, messageOf(error)) };
  }
}

async function finishOne(ctx: RunContext, entry: Opened): Promise<Settled> {
  const base = baseOf(entry);
  const { open } = entry;
  if (!open.ok || open.merged) return settle(base, { open });
  try {
    const settled = await finishEpoch(ctx, entry, base, "finish");
    if (ctx.options.retryBlocked !== true || !isBlocked(settled.record.state)) return settled;
    return await retryEpochs(ctx, entry, base, settled);
  } catch (error) {
    const record: PullRecord = { ...base, prNumber: open.prNumber, url: open.url, state: "error", detail: messageOf(error) };
    return { record, skipped: false };
  }
}

type RecordBase = Omit<PullRecord, "prNumber" | "url" | "state" | "detail">;

function isBlocked(state: PullState): boolean {
  return state === "gate_failed" || state === "gate_timeout";
}

function wasReplayed(epoch: OmegaDurableTaskEpochReceipt): boolean {
  return epoch.steps.every((step) => step.replayed);
}

async function runFinishEpoch(
  ctx: RunContext,
  entry: Opened,
  suffix: string,
): Promise<OmegaDurableTaskEpochReceipt> {
  const { mutantId } = entry.item.outcome;
  const steps = [gateStep(ctx, entry.open), mergeStep(ctx, entry.item, entry.open)];
  return runEpochOf(ctx, `m${mutantId}-${suffix}`, [GATE_STEP, MERGE_STEP], steps);
}

async function finishEpoch(ctx: RunContext, entry: Opened, base: RecordBase, suffix: string): Promise<Settled> {
  const epoch = await runFinishEpoch(ctx, entry, suffix);
  return settle(base, { ...resultsOf(epoch), open: entry.open });
}

async function retryEpochs(ctx: RunContext, entry: Opened, base: RecordBase, first: Settled): Promise<Settled> {
  let settled = first;
  for (let k = 1; k <= MAX_RETRY_EPOCHS; k += 1) {
    const epoch = await runFinishEpoch(ctx, entry, `retry${k}`);
    settled = settle(base, { ...resultsOf(epoch), open: entry.open });
    const fresh = !wasReplayed(epoch);
    if (fresh) logRetry(ctx, settled.record, k);
    if (fresh || !isBlocked(settled.record.state)) return settled;
  }
  return settled;
}

function logRetry(ctx: RunContext, record: PullRecord, k: number): void {
  const pull = record.prNumber === null ? "pull request not opened" : `pull request #${record.prNumber}`;
  ctx.options.log.line("publisher", `mutant ${record.mutantId} ${pull} on ${record.branch}: retry ${k}: ${record.state}`);
}

function latestReceipt(options: PublishOptions, mutantId: string): Receipt | undefined {
  const matches = options.ledger
    .read()
    .filter((receipt) => receipt.runId === options.runId && receipt.verdict.mutantId === mutantId);
  return matches[matches.length - 1];
}

function branchOf(prefix: string, mutantId: string): string {
  return `${prefix}/m${mutantId}`;
}

async function runEpochOf(
  ctx: RunContext,
  epochId: string,
  stepIds: string[],
  steps: OmegaDurableTaskStepDefinition[],
): Promise<OmegaDurableTaskEpochReceipt> {
  const takeOverStepIds = await unsafeStartedSteps(ctx, epochId, stepIds);
  if (takeOverStepIds.length > 0) {
    ctx.options.log.line("publisher", `epoch ${epochId} taking over interrupted step ${takeOverStepIds.join(", ")}`);
  }
  return runOmegaDurableTaskEpoch({
    taskId: ctx.taskId,
    epochId,
    steps,
    journal: ctx.journal,
    takeOverStepIds,
    claimLeaseMs: ctx.publish.checkTimeoutMin * MINUTE_MS + LEASE_SLACK_MS,
  });
}

async function unsafeStartedSteps(ctx: RunContext, epochId: string, stepIds: string[]): Promise<string[]> {
  const plan = await planOmegaDurableTaskRecovery({
    taskId: ctx.taskId,
    epochId,
    journal: ctx.journal,
    expectedStepIds: stepIds,
    staleAfterMs: 0,
  });
  return [...plan.unsafeStartedStepIds];
}

function openStep(ctx: RunContext, item: WorkItem, receipt: Receipt | undefined): OmegaDurableTaskStepDefinition {
  const branch = branchOf(ctx.publish.branchPrefix, item.outcome.mutantId);
  return {
    stepId: OPEN_STEP,
    stepKind: "activity",
    handler: async () => ({
      result: await guarded(() => openPull(ctx, item, receipt), (error) => openFailure(branch, error)),
    }),
  };
}

function gateStep(ctx: RunContext, open: OpenResult): OmegaDurableTaskStepDefinition {
  return {
    stepId: GATE_STEP,
    stepKind: "activity",
    handler: async () => ({ result: await guarded(() => gatePull(ctx, open), gateFailure) }),
  };
}

function mergeStep(ctx: RunContext, item: WorkItem, open: OpenResult): OmegaDurableTaskStepDefinition {
  return {
    stepId: MERGE_STEP,
    stepKind: "activity",
    handler: async (context) => ({
      result: await guarded(
        () => mergeIfPassed(ctx, item, open, priorOf<GateResult>(context.priorResults, GATE_STEP)),
        mergeFailure,
      ),
    }),
  };
}

function priorOf<T>(results: Readonly<Record<string, unknown>>, stepId: string): T | undefined {
  return results[stepId] as T | undefined;
}

function resultsOf(epoch: OmegaDurableTaskEpochReceipt): StepResults {
  const results: Readonly<Record<string, unknown>> = Object.fromEntries(
    epoch.steps.map((step): [string, unknown] => [step.stepId, step.result]),
  );
  return {
    open: priorOf<OpenResult>(results, OPEN_STEP),
    gate: priorOf<GateResult>(results, GATE_STEP),
    merge: priorOf<MergeResult>(results, MERGE_STEP),
  };
}

async function guarded<T>(work: () => Promise<T>, onError: (message: string) => T): Promise<T> {
  try {
    return await work();
  } catch (error) {
    return onError(messageOf(error));
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function succeeded(result: ExecResult): boolean {
  return result.exitCode === 0;
}

function failureText(command: string, args: string[], result: ExecResult): string {
  const detail = result.spawnError ?? (result.stderr.trim() || `exit code ${String(result.exitCode)}`);
  return `${command} ${args.slice(0, 2).join(" ")} failed: ${detail}`;
}

async function must(run: Runner, command: string, args: string[]): Promise<string> {
  const result = await run(command, args);
  if (!succeeded(result)) throw new Error(failureText(command, args, result));
  return result.stdout;
}

function openFailure(branch: string, error: string): OpenResult {
  return { ok: false, prNumber: null, url: null, branch, merged: false, error };
}

function gateFailure(error: string): GateResult {
  return { ok: false, conclusion: null, error };
}

function mergeFailure(error: string): MergeResult {
  return { ok: false, merged: false, error };
}

function openedPull(branch: string, pull: PullRef, merged: boolean): OpenResult {
  return { ok: true, prNumber: pull.number, url: pull.url, branch, merged, error: null };
}

async function openPull(ctx: RunContext, item: WorkItem, receipt: Receipt | undefined): Promise<OpenResult> {
  const branch = branchOf(ctx.publish.branchPrefix, item.outcome.mutantId);
  try {
    return await openBranchPull(ctx, item, receipt, branch);
  } finally {
    await ctx.run("git", ["switch", ctx.publish.baseBranch]);
  }
}

async function openBranchPull(ctx: RunContext, item: WorkItem, receipt: Receipt | undefined, branch: string): Promise<OpenResult> {
  await must(ctx.run, "git", ["fetch", "origin", ctx.publish.baseBranch]);
  const listed = await listPulls(ctx, branch);
  const merged = listed.find((pull) => pull.state === "MERGED");
  if (merged !== undefined) return openedPull(branch, merged, true);
  const open = listed.find((pull) => pull.state === "OPEN");
  if (open !== undefined) return openedPull(branch, open, false);
  const created = await createPull(ctx, item, receipt, branch);
  ctx.options.log.line("publisher", `mutant ${item.outcome.mutantId} pull request #${created.number} on ${branch}: opened`);
  return openedPull(branch, created, false);
}

async function listPulls(ctx: RunContext, branch: string): Promise<PullListing[]> {
  const args = ["pr", "list", "-R", ctx.publish.repo, "--head", branch, "--state", "all", "--json", "number,url,state"];
  const value: unknown = JSON.parse(await must(ctx.run, "gh", args));
  if (!Array.isArray(value)) throw new Error(`gh pr list for ${branch} did not return a list`);
  return value.filter(isListing);
}

async function createPull(ctx: RunContext, item: WorkItem, receipt: Receipt | undefined, branch: string): Promise<PullRef> {
  const mutant = requireMutant(item);
  const { repo, baseBranch } = ctx.publish;
  const subject = commitSubject(item.outcome);
  await checkoutBranch(ctx, branch);
  await commitTest(ctx, item.outcome, subject);
  await must(ctx.run, "git", ["push", "origin", branch]);
  const body = prBody(mutant, ctx.options.runId, receipt);
  await must(ctx.run, "gh", ["pr", "create", "-R", repo, "--base", baseBranch, "--head", branch, "--title", subject, "--body", body]);
  return viewPull(ctx, branch);
}

async function commitTest(ctx: RunContext, outcome: ProvenOutcome, subject: string): Promise<void> {
  assertTestPath(ctx.options.config.allowedTestDir, outcome.testFile);
  await must(ctx.run, "git", ["add", "--", outcome.testFile]);
  const staged = await ctx.run("git", ["diff", "--cached", "--quiet", "--", outcome.testFile]);
  if (staged.exitCode === 0) return;
  if (staged.exitCode !== 1) throw new Error(failureText("git", ["diff", "--cached"], staged));
  await must(ctx.run, "git", ["commit", "-m", subject, "-m", commitBody(outcome), "--", outcome.testFile]);
}

function assertTestPath(allowedTestDir: string, testFile: string): void {
  const folder = allowedTestDir.split("/").filter((part) => part !== "").join("/");
  const inside = testFile.startsWith(`${folder}/`);
  if (!inside || isAbsolute(testFile) || testFile.split("/").includes("..")) {
    throw new Error(`${testFile} is not inside ${allowedTestDir}`);
  }
}

function requireMutant(item: WorkItem): Mutant {
  if (item.mutant === undefined) throw new Error(`scout.json has no mutant ${item.outcome.mutantId}`);
  return item.mutant;
}

async function checkoutBranch(ctx: RunContext, branch: string): Promise<void> {
  const local = await ctx.run("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`]);
  const args = succeeded(local)
    ? ["switch", branch]
    : ["switch", "-c", branch, `origin/${ctx.publish.baseBranch}`];
  await must(ctx.run, "git", args);
}

async function viewPull(ctx: RunContext, branch: string): Promise<PullRef> {
  const args = ["pr", "view", branch, "-R", ctx.publish.repo, "--json", "number,url"];
  const value: unknown = JSON.parse(await must(ctx.run, "gh", args));
  if (!isPullRef(value)) throw new Error(`gh pr view ${branch} returned no number and url`);
  return value;
}

function commitSubject(outcome: ProvenOutcome): string {
  return `Add test for mutant ${outcome.mutantId} in ${outcome.file}:${outcome.line}`;
}

function commitBody(outcome: ProvenOutcome): string {
  return `Mutator: ${outcome.mutator}\nVerdict: ${outcome.reason}`;
}

function prBody(mutant: Mutant, runId: string, receipt: Receipt | undefined): string {
  const ledger = receipt === undefined ? "none" : `receipt ${receipt.seq}, hash ${receipt.hash}`;
  return [
    `Planted bug: ${mutant.file} line ${mutant.start.line}, mutator ${mutant.mutator}.`,
    `Original: ${mutant.original}`,
    `Replacement: ${mutant.replacement}`,
    "This test was written by Tirion and verified by Temper's Referee: it passes on the real code and fails on the bugged code.",
    `Temper run: ${runId}`,
    `Ledger: ${ledger}`,
    "",
    "This pull request must not be merged until the SonarQube check passes.",
  ].join("\n");
}

function isPullRef(value: unknown): value is PullRef {
  if (typeof value !== "object" || value === null) return false;
  const { number, url } = value as { number?: unknown; url?: unknown };
  return typeof number === "number" && typeof url === "string";
}

function isListing(value: unknown): value is PullListing {
  return isPullRef(value) && typeof (value as { state?: unknown }).state === "string";
}

async function gatePull(ctx: RunContext, open: OpenResult | undefined): Promise<GateResult> {
  if (open === undefined || !open.ok || open.prNumber === null) return gateFailure("the pull request was not opened");
  if (open.merged) return { ok: true, conclusion: "skipped", error: null };
  return waitForCheck(ctx, open.prNumber);
}

async function waitForCheck(ctx: RunContext, prNumber: number): Promise<GateResult> {
  const deadline = ctx.now().getTime() + ctx.publish.checkTimeoutMin * MINUTE_MS;
  for (;;) {
    if (ctx.options.signal?.aborted === true) return gateOf("aborted");
    const bucket = await gateBucket(ctx, prNumber);
    if (bucket === "pass") return gateOf("pass");
    if (bucket === "fail") return gateOf("fail");
    if (ctx.now().getTime() >= deadline) return gateOf("timeout");
    await ctx.sleep(ctx.publish.pollSeconds * 1000);
  }
}

function gateOf(conclusion: GateConclusion): GateResult {
  return { ok: true, conclusion, error: null };
}

async function gateBucket(ctx: RunContext, prNumber: number): Promise<"pass" | "fail" | "pending"> {
  const args = ["pr", "checks", String(prNumber), "-R", ctx.publish.repo, "--json", "name,bucket"];
  const result = await ctx.run("gh", args);
  return judgeChecks(parseChecks(result.stdout), ctx.publish.requiredCheck);
}

function judgeChecks(checks: CheckEntry[], requiredName: string): "pass" | "fail" | "pending" {
  const required = checks.find((entry) => entry.name === requiredName);
  const others = checks.filter((entry) => entry !== required);
  const broken = (entry: CheckEntry): boolean => entry.bucket === "fail" || entry.bucket === "cancel";
  if (required === undefined) return others.some(broken) ? "fail" : "pending";
  if (broken(required) || others.some(broken)) return "fail";
  const waiting = required.bucket !== "pass" || others.some((entry) => entry.bucket === "pending");
  return waiting ? "pending" : "pass";
}

function parseChecks(stdout: string): CheckEntry[] {
  try {
    const value: unknown = JSON.parse(stdout);
    return Array.isArray(value) ? value.filter(isCheckEntry) : [];
  } catch {
    return [];
  }
}

function isCheckEntry(value: unknown): value is CheckEntry {
  if (typeof value !== "object" || value === null) return false;
  const { name, bucket } = value as { name?: unknown; bucket?: unknown };
  return typeof name === "string" && typeof bucket === "string";
}

async function mergeIfPassed(
  ctx: RunContext,
  item: WorkItem,
  open: OpenResult | undefined,
  gate: GateResult | undefined,
): Promise<MergeResult> {
  if (open === undefined || !open.ok || open.prNumber === null || open.merged) return NO_MERGE;
  if (gate?.conclusion !== "pass" || !ctx.publish.merge) return NO_MERGE;
  return mergePull(ctx, item.outcome.testFile, open.prNumber);
}

async function mergePull(ctx: RunContext, testFile: string, prNumber: number): Promise<MergeResult> {
  const { repo, baseBranch } = ctx.publish;
  await must(ctx.run, "gh", ["pr", "merge", String(prNumber), "-R", repo, "--squash", "--delete-branch"]);
  await verifyMerged(ctx, prNumber);
  await rm(join(ctx.options.config.repoDir, testFile), { force: true });
  await must(ctx.run, "git", ["switch", baseBranch]);
  await must(ctx.run, "git", ["pull", "--ff-only", "origin", baseBranch]);
  return { ok: true, merged: true, error: null };
}

async function verifyMerged(ctx: RunContext, prNumber: number): Promise<void> {
  const args = ["pr", "view", String(prNumber), "-R", ctx.publish.repo, "--json", "state"];
  const value = JSON.parse(await must(ctx.run, "gh", args)) as { state?: unknown };
  if (value.state !== "MERGED") throw new Error(`pull request #${prNumber} is ${String(value.state)} after merge`);
}

function settle(base: Omit<PullRecord, "prNumber" | "url" | "state" | "detail">, results: StepResults): Settled {
  const { state, detail } = settlementOf(results);
  return {
    record: { ...base, prNumber: results.open?.prNumber ?? null, url: results.open?.url ?? null, state, detail },
    skipped: results.open?.merged === true,
  };
}

function settlementOf(results: StepResults): Settlement {
  const { open, gate, merge } = results;
  if (open === undefined || !open.ok) return errorOf(open?.error ?? "the open step did not finish");
  if (open.merged) return { state: "merged", detail: "the pull request was already merged" };
  if (gate === undefined || !gate.ok || gate.conclusion === null) {
    return errorOf(gate?.error ?? "the gate step did not finish");
  }
  return gateSettlementOf(gate.conclusion, merge);
}

function gateSettlementOf(conclusion: GateConclusion, merge: MergeResult | undefined): Settlement {
  switch (conclusion) {
    case "pass":
      return passedSettlementOf(merge);
    case "fail":
      return { state: "gate_failed", detail: "the required check or another check on the pull request failed" };
    case "timeout":
      return { state: "gate_timeout", detail: "the checks did not finish in time" };
    default:
      return errorOf("the run stopped before the required check finished");
  }
}

function passedSettlementOf(merge: MergeResult | undefined): Settlement {
  if (merge === undefined || !merge.ok) return errorOf(merge?.error ?? "the merge step did not finish");
  if (merge.merged) return { state: "merged", detail: "the required check passed and the pull request was merged" };
  return { state: "open_gate_passed", detail: "the required check passed; merge is disabled in config" };
}

function errorOf(detail: string): Settlement {
  return { state: "error", detail };
}
