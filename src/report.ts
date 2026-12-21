import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { TemperConfig } from "./config.js";
import type { CrewSummary, MutantOutcome, OutcomeState, StopReason } from "./crew.js";
import { Ledger } from "./ledger.js";
import type { PullRecord, PullState } from "./publish.js";
import { readLog } from "./runlog.js";
import type { MutationScore, Receipt } from "./types.js";
import { DOES_NOT_COMPILE } from "./verdict.js";

export interface Pulls {
  repo: string;
  records: PullRecord[];
}

export interface ReportInput {
  runId: string | null;
  before: MutationScore | null;
  after: MutationScore | null;
  afterSurvivorIds: string[] | null;
  summary: CrewSummary | null;
  pulls: Pulls | null;
  receipts: Receipt[];
  ledger: { ok: boolean; count: number; brokenAt?: number };
  logLines: string[];
  generatedAt: string;
}

const SCOUT_FILE = "scout.json";
const AFTER_DIR = "after";
const SUMMARY_FILE = "crew-summary.json";
const RUN_FILE = "run.json";
const PULLS_FILE = "pulls.json";
const LEDGER_FILE = "receipts.jsonl";
const WRITER_ROLE = "writer";
const CAP_LENGTH = 160;
const MS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const SCORE_KEYS = ["killed", "timeout", "survived", "noCoverage", "valid", "score"];
const COUNT_KEYS = ["proven", "gaveUp", "errored", "remaining"];
const TOKEN_KEYS = ["input", "output"];
const STEP_KEYS = ["replayedSteps", "freshSteps"];
const UNCLEAN_STOPS: StopReason[] = ["provider_unavailable", "too_many_errors", "aborted"];
const STOP_TEXT: Record<StopReason, string> = {
  finished: "the crew finished the mutants it chose to try",
  max_mutants: "the mutant limit was reached",
  deadline: "the time limit was reached",
  provider_unavailable: "the model provider was unavailable",
  too_many_errors: "too many errors happened",
  aborted: "someone stopped the run with a signal",
};
const RESULT_HEADING = "## Result";
const NO_SUMMARY = "No crew summary was written, so this is not known.";
const CLEAN = "Nothing in the log or ledger shows a problem.";
const LIMITS =
  "A proven test catches only the planted bug it was judged against. " +
  "Claimed equivalent bugs are the model's claim and nobody checked them. " +
  "Mutants not reached were not tried.";
const PROVEN_INTRO =
  "The Referee verified each of these: the test passes on the real code, fails on the bugged code, and passes again.";
const PROVEN_HEADERS = ["Mutant", "File:line", "Mutator", "Attempts", "Test file"];
const GAVE_UP_HEADERS = ["Mutant", "File:line", "Mutator", "Attempts", "What happened"];
const PULL_HEADERS = ["Mutant", "Pull request", "Result", "Detail"];
const PULL_INTRO = "Each pull request merges only when the SonarQube check and every other check on it pass.";
const BLOCKED_STATES: PullState[] = ["gate_failed", "gate_timeout"];
const UNFINISHED_STATES: PullState[] = [...BLOCKED_STATES, "open_gate_passed"];
const MAX_LISTED_PULLS = 5;
const NO_TESTS_RAN = "no tests ran";
const PULL_STATES: readonly string[] = ["merged", "open_gate_passed", "gate_failed", "gate_timeout", "error"];
const PULL_RESULT: Record<PullState, string> = {
  merged: "merged after SonarQube and the other checks passed",
  open_gate_passed: "checks passed, merge is switched off",
  gate_failed: "blocked: a check failed, left open",
  gate_timeout: "blocked: the checks did not finish, left open",
  error: "error",
};

type Json = Record<string, unknown>;

interface ScoutRead {
  score: MutationScore;
  survivorIds: string[];
}

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasNumbers(record: Json, keys: readonly string[]): boolean {
  return keys.every((key) => typeof record[key] === "number");
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return undefined;
  }
}

function isMutationScore(value: unknown): value is MutationScore {
  return isRecord(value) && hasNumbers(value, SCORE_KEYS);
}

function isCrewSummary(value: unknown): value is CrewSummary {
  if (!isRecord(value)) return false;
  const { counts, tokens, outcomes } = value;
  return (
    typeof value.runId === "string" &&
    typeof value.stopReason === "string" &&
    typeof value.startedAt === "string" &&
    typeof value.endedAt === "string" &&
    Array.isArray(outcomes) &&
    outcomes.every(isRecord) &&
    isRecord(counts) &&
    hasNumbers(counts, COUNT_KEYS) &&
    isRecord(tokens) &&
    hasNumbers(tokens, TOKEN_KEYS) &&
    hasNumbers(value, STEP_KEYS)
  );
}

function survivorIdsOf(mutants: unknown[]): string[] {
  return mutants.flatMap((mutant) => (isRecord(mutant) && typeof mutant.id === "string" ? [mutant.id] : []));
}

function readScout(dir: string): ScoutRead | undefined {
  const value = readJson(join(dir, SCOUT_FILE));
  if (!isRecord(value) || !isMutationScore(value.score) || !Array.isArray(value.mutants)) return undefined;
  return { score: value.score, survivorIds: survivorIdsOf(value.mutants) };
}

function readSummary(stateDir: string): CrewSummary | undefined {
  const value = readJson(join(stateDir, SUMMARY_FILE));
  return isCrewSummary(value) ? value : undefined;
}

function readRunId(stateDir: string): string | undefined {
  const value = readJson(join(stateDir, RUN_FILE));
  return isRecord(value) && typeof value.runId === "string" ? value.runId : undefined;
}

function isPullRecord(value: unknown): value is PullRecord {
  return (
    isRecord(value) &&
    typeof value.mutantId === "string" &&
    typeof value.state === "string" &&
    PULL_STATES.includes(value.state) &&
    typeof value.detail === "string" &&
    (value.url === null || typeof value.url === "string") &&
    (value.prNumber === null || typeof value.prNumber === "number")
  );
}

function readPulls(stateDir: string): Pulls | null {
  const value = readJson(join(stateDir, PULLS_FILE));
  if (!isRecord(value) || typeof value.repo !== "string" || !Array.isArray(value.records)) return null;
  return value.records.every(isPullRecord) ? { repo: value.repo, records: value.records } : null;
}

function readLedger(path: string): Pick<ReportInput, "receipts" | "ledger"> {
  try {
    const ledger = new Ledger(path);
    const receipts = ledger.read();
    const { ok, count, brokenAt } = ledger.verify();
    return { receipts, ledger: { ok, count, brokenAt } };
  } catch {
    return { receipts: [], ledger: { ok: false, count: 0 } };
  }
}

export function loadReportInput(config: TemperConfig, now: () => Date = () => new Date()): ReportInput {
  const summary = readSummary(config.stateDir) ?? null;
  const runId = readRunId(config.stateDir) ?? summary?.runId ?? null;
  const before = readScout(config.stateDir);
  const after = readScout(join(config.stateDir, AFTER_DIR));
  return {
    runId,
    before: before?.score ?? null,
    after: after?.score ?? null,
    afterSurvivorIds: after?.survivorIds ?? null,
    summary,
    pulls: readPulls(config.stateDir),
    ...readLedger(join(config.stateDir, LEDGER_FILE)),
    logLines: runId === null ? [] : readLog(join(config.runsDir, `${runId}.log`)),
    generatedAt: now().toISOString(),
  };
}

export function resultSection(markdown: string): string[] {
  const lines = markdown.split("\n");
  const start = lines.indexOf(RESULT_HEADING);
  if (start === -1) return [];
  const next = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  return lines.slice(start, next === -1 ? lines.length : next);
}

function plain(text: string): string {
  const capped = text.length > CAP_LENGTH ? `${text.slice(0, CAP_LENGTH - 3)}...` : text;
  return capped.replace(/[\r\n]+/g, " ");
}

function cell(text: string): string {
  return plain(text).replace(/\|/g, "\\|");
}

function count(n: number, noun: string, plural = `${noun}s`): string {
  return `${n} ${n === 1 ? noun : plural}`;
}

function bullets(items: string[]): string[] {
  return items.map((item) => `- ${item}`);
}

function when(n: number, text: string): string[] {
  return n === 0 ? [] : [text];
}

function section(title: string, body: string[]): string[] {
  return [`## ${title}`, "", ...body, ""];
}

function table(headers: string[], rows: string[][]): string[] {
  const line = (cells: string[]): string => `| ${cells.join(" | ")} |`;
  return [line(headers), line(headers.map(() => "---")), ...rows.map(line)];
}

function scoreText(score: MutationScore): string {
  return `${score.score}% (${score.killed + score.timeout} of ${score.valid} caught)`;
}

function outcomesOf(summary: CrewSummary, state: OutcomeState): MutantOutcome[] {
  return summary.outcomes.filter((outcome) => outcome.state === state);
}

function timeBounds(input: ReportInput): { start: string | undefined; end: string | undefined } {
  const stamps = input.logLines.map((line) => line.split(" ")[0] ?? "").filter((stamp) => stamp !== "");
  return {
    start: stamps[0] ?? input.summary?.startedAt,
    end: input.summary?.endedAt ?? stamps[stamps.length - 1],
  };
}

function spanMs(start: string | undefined, end: string | undefined): number | undefined {
  if (start === undefined || end === undefined) return undefined;
  const span = Date.parse(end) - Date.parse(start);
  return Number.isNaN(span) ? undefined : span;
}

function formatDuration(ms: number): string {
  if (ms < MS_PER_MINUTE) return `${Math.round(ms / MS_PER_SECOND)} s`;
  if (ms < MS_PER_HOUR) {
    const seconds = Math.round(ms / MS_PER_SECOND);
    return `${Math.floor(seconds / SECONDS_PER_MINUTE)} min ${seconds % SECONDS_PER_MINUTE} s`;
  }
  const minutes = Math.round(ms / MS_PER_MINUTE);
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function runFacts(input: ReportInput): string[] {
  const { start, end } = timeBounds(input);
  const span = spanMs(start, end);
  const facts = [
    `Run id: ${input.runId ?? "unknown"}.`,
    `Started: ${start ?? "unknown"}.`,
    `Ended: ${end ?? "unknown"}.`,
  ];
  if (span !== undefined) facts.push(`Duration: ${formatDuration(span)}.`);
  if (input.summary === null) facts.push("The run did not finish cleanly: it wrote no crew summary.");
  facts.push(`Generated: ${input.generatedAt}.`);
  return facts;
}

function crewCountLines(summary: CrewSummary | null): string[] {
  if (summary === null) return [NO_SUMMARY];
  const { counts } = summary;
  return [
    `Proven: ${counts.proven}.`,
    `Gave up: ${counts.gaveUp}.`,
    `Errored: ${counts.errored}.`,
    `Not reached: ${counts.remaining}.`,
    `Stop reason: ${STOP_TEXT[summary.stopReason]}.`,
  ];
}

function resultLines(input: ReportInput): string[] {
  return bullets([
    input.before === null ? "Mutation score before: not available." : `Mutation score before: ${scoreText(input.before)}.`,
    input.after === null
      ? "After score not measured; run temper rescore."
      : `Mutation score after: ${scoreText(input.after)}, measured by a fresh Stryker run.`,
    ...crewCountLines(input.summary),
    pullResultLine(input.pulls),
  ]);
}

function isMerged(pulls: Pulls, mutantId: string): boolean {
  return pulls.records.some((record) => record.mutantId === mutantId && record.state === "merged");
}

function notRerunLine(n: number): string {
  const tests = n === 1 ? "its test" : "their tests";
  return `Not part of the re-run: ${count(n, "proven mutant")} not merged, so the re-run did not include ${tests}.`;
}

function rerunLines(summary: CrewSummary | null, survivorIds: string[], pulls: Pulls | null): string[] {
  if (summary === null) return bullets([NO_SUMMARY]);
  const proven = outcomesOf(summary, "proven");
  const measured = pulls === null ? proven : proven.filter((outcome) => isMerged(pulls, outcome.mutantId));
  const disagreeing = measured.filter((outcome) => survivorIds.includes(outcome.mutantId));
  const confirmed = measured.length - disagreeing.length;
  const unmeasured = proven.length - measured.length;
  const label = pulls === null ? "proven mutant" : "merged proven mutant";
  return bullets([
    `Confirmed by the re-run: ${confirmed} of ${count(measured.length, label)}.`,
    ...when(unmeasured, notRerunLine(unmeasured)),
    ...disagreeing.map(
      (outcome) =>
        `${outcome.mutantId} at ${outcome.file}:${outcome.line} still survives the re-run: ` +
        "the Referee proved it, the re-run disagrees.",
    ),
  ]);
}

function rerunSection(input: ReportInput): string[] {
  if (input.afterSurvivorIds === null) return [];
  return section("Checked by an independent re-run", rerunLines(input.summary, input.afterSurvivorIds, input.pulls));
}

function unmergedLines(summary: CrewSummary, pulls: Pulls | null): string[] {
  const proven = outcomesOf(summary, "proven");
  if (pulls === null) {
    return when(proven.length, `No pull requests were opened for ${count(proven.length, "proven test")}. Run temper publish.`);
  }
  const n = proven.filter((outcome) => !isMerged(pulls, outcome.mutantId)).length;
  const them = n === 1 ? "it" : "them";
  return when(n, `${count(n, "proven test")} not merged. Run temper publish again to open and merge ${them}.`);
}

function unfinishedLines(pulls: Pulls | null): string[] {
  if (pulls === null) return [];
  const unfinished = pulls.records.filter((record) => UNFINISHED_STATES.includes(record.state));
  const numbers = unfinished.flatMap((record) => (record.prNumber === null ? [] : [`#${record.prNumber}`]));
  const more = unfinished.length > MAX_LISTED_PULLS ? ` and ${unfinished.length - MAX_LISTED_PULLS} more` : "";
  const listed = numbers.slice(0, MAX_LISTED_PULLS).join(", ");
  return when(unfinished.length, `${count(unfinished.length, "pull request")} blocked or left open: ${listed}${more}.`);
}

function unreachedLines(summary: CrewSummary): string[] {
  const r = summary.counts.remaining;
  const them = r === 1 ? "it" : "them";
  return when(r, `${count(r, "mutant")} not reached. Run the crew again to try ${them}.`);
}

function nextStepLines(input: ReportInput): string[] {
  if (input.summary === null) return bullets([NO_SUMMARY]);
  const steps = [
    ...unmergedLines(input.summary, input.pulls),
    ...unfinishedLines(input.pulls),
    ...unreachedLines(input.summary),
  ];
  return bullets(steps.length === 0 ? ["Nothing needs action."] : steps);
}

function provenLines(summary: CrewSummary | null): string[] {
  if (summary === null) return [NO_SUMMARY];
  const proven = outcomesOf(summary, "proven");
  if (proven.length === 0) return ["No mutant was proven."];
  const rows = proven.map((outcome) => [
    cell(outcome.mutantId),
    cell(`${outcome.file}:${outcome.line}`),
    cell(outcome.mutator),
    String(outcome.attempts),
    cell(outcome.testFile ?? "none"),
  ]);
  return [PROVEN_INTRO, "", ...table(PROVEN_HEADERS, rows)];
}

function countPulls(records: PullRecord[], states: readonly PullState[]): number {
  return records.filter((record) => states.includes(record.state)).length;
}

function pullResultLine(pulls: Pulls | null): string {
  if (pulls === null) return "Pull requests: not published; run temper publish.";
  const { records } = pulls;
  const opened = records.filter((record) => record.prNumber !== null).length;
  const merged = countPulls(records, ["merged"]);
  const blocked = countPulls(records, BLOCKED_STATES);
  const errored = countPulls(records, ["error"]);
  return `Pull requests: ${opened} opened, ${merged} merged after the checks passed, ${blocked} blocked, ${errored} errored.`;
}

function pullLink(record: PullRecord): string {
  return record.url === null ? "none" : `[#${record.prNumber}](${record.url})`;
}

function pullRow(record: PullRecord): string[] {
  return [cell(record.mutantId), pullLink(record), PULL_RESULT[record.state], cell(record.detail)];
}

function pullLines(pulls: Pulls | null): string[] {
  if (pulls === null) return ["No pull requests were published."];
  return [PULL_INTRO, "", ...table(PULL_HEADERS, pulls.records.map(pullRow))];
}

function pullProblems(pulls: Pulls | null): string[] {
  if (pulls === null) return [];
  const blocked = countPulls(pulls.records, BLOCKED_STATES);
  const errored = countPulls(pulls.records, ["error"]);
  return [
    ...when(blocked, `${count(blocked, "pull request")} blocked by a check and left open.`),
    ...when(errored, `${count(errored, "pull request")} errored.`),
  ];
}

function gaveUpLabel(outcome: MutantOutcome): string {
  if (outcome.reason === DOES_NOT_COMPILE) return "cannot be planted";
  return outcome.verdictKind === "claimed_equivalent" ? "claimed by the model, not verified" : "tried and failed";
}

function gaveUpRow(outcome: MutantOutcome): string[] {
  const label = gaveUpLabel(outcome);
  return [
    cell(outcome.mutantId),
    cell(`${outcome.file}:${outcome.line}`),
    cell(outcome.mutator),
    String(outcome.attempts),
    `${label}: ${cell(outcome.reason)}`,
  ];
}

function gaveUpLines(summary: CrewSummary | null): string[] {
  if (summary === null) return [NO_SUMMARY];
  const gaveUp = outcomesOf(summary, "gave_up");
  if (gaveUp.length === 0) return ["No mutant was given up on."];
  return table(GAVE_UP_HEADERS, gaveUp.map(gaveUpRow));
}

function tally(kinds: string[]): string {
  const counts = new Map<string, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  return [...counts].map(([kind, n]) => `${n} ${kind}`).join(", ");
}

function noTestsRanLine(n: number): string {
  const verb = n === 1 ? "was" : "were";
  return (
    `${count(n, "judgment")} ${verb} inconclusive because no tests ran on the planted bug. ` +
    "This often means the planted bug does not compile, so no test can run."
  );
}

function doesNotCompileLine(n: number): string {
  const verb = n === 1 ? "was" : "were";
  return (
    `${count(n, "judgment")} ${verb} inconclusive because the planted bug does not compile, ` +
    "so no test can run on it. The crew does not retry these."
  );
}

function ledgerProblems(input: ReportInput): string[] {
  const other = input.receipts.map((receipt) => receipt.verdict.kind).filter((kind) => kind !== "proven");
  const noTests = input.receipts.filter(
    ({ verdict }) => verdict.kind === "inconclusive" && verdict.reason.includes(NO_TESTS_RAN),
  ).length;
  const noCompile = input.receipts.filter(
    ({ verdict }) => verdict.kind === "inconclusive" && verdict.reason === DOES_NOT_COMPILE,
  ).length;
  return [
    ...when(other.length, `Ledger verdicts other than proven: ${tally(other)}.`),
    ...when(noTests, noTestsRanLine(noTests)),
    ...when(noCompile, doesNotCompileLine(noCompile)),
    ...(input.ledger.ok ? [] : ["The ledger does not verify."]),
  ];
}

function parseLogLine(line: string): { role: string; message: string } {
  const afterTime = line.slice(line.indexOf(" ") + 1).trimStart();
  const roleEnd = afterTime.indexOf(" ");
  if (line !== line.trimStart() || !line.includes(" ") || roleEnd < 0) return { role: "", message: "" };
  return { role: afterTime.slice(0, roleEnd), message: afterTime.slice(roleEnd).trimStart() };
}

function countMessages(lines: string[], text: string): number {
  return lines.filter((line) => parseLogLine(line).message.includes(text)).length;
}

function countWriterLines(lines: string[], text: string): number {
  return lines.filter((line) => {
    const { role, message } = parseLogLine(line);
    return role === WRITER_ROLE && message.includes(text);
  }).length;
}

function logProblems(lines: string[]): string[] {
  const failures = countWriterLines(lines, "failed:");
  const refusals = countWriterLines(lines, "asked for a permission");
  const waits = countMessages(lines, "Tirion unavailable");
  const crashes = countMessages(lines, "took over the lock");
  const interrupted = countMessages(lines, "taking over interrupted step");
  return [
    ...when(failures, `${count(failures, "writer failure")} recorded in the log.`),
    ...when(waits, `${count(waits, "provider wait")}: the log says "Tirion unavailable".`),
    ...when(refusals, `${count(refusals, "permission refusal")} from the writer.`),
    ...when(crashes, `${count(crashes, "crash", "crashes")} survived: the run was killed and started again.`),
    ...when(interrupted, `${count(interrupted, "interrupted step")} run again from the start.`),
  ];
}

function retryProblems(outcomes: MutantOutcome[]): string[] {
  const retried = outcomes.filter((outcome) => outcome.attempts > 1).length;
  return when(retried, `${count(retried, "mutant")} needed more than one attempt.`);
}

function erroredProblems(outcomes: MutantOutcome[]): string[] {
  return outcomes
    .filter((outcome) => outcome.state === "errored")
    .map((outcome) => `${outcome.mutantId} at ${outcome.file}:${outcome.line} errored: ${plain(outcome.reason)}`);
}

function stopProblems(summary: CrewSummary | null): string[] {
  if (summary === null) return ["The run wrote no crew summary, so it did not finish cleanly."];
  return UNCLEAN_STOPS.includes(summary.stopReason)
    ? [`The run did not stop cleanly: ${STOP_TEXT[summary.stopReason]}.`]
    : [];
}

function problemLines(input: ReportInput): string[] {
  const outcomes = input.summary?.outcomes ?? [];
  const problems = [
    ...retryProblems(outcomes),
    ...ledgerProblems(input),
    ...logProblems(input.logLines),
    ...erroredProblems(outcomes),
    ...pullProblems(input.pulls),
    ...stopProblems(input.summary),
  ];
  return problems.length === 0 ? [CLEAN] : bullets(problems);
}

function costLines(input: ReportInput, summary: CrewSummary): string[] {
  const { tokens, replayedSteps, freshSteps, counts } = summary;
  const lines = [
    `Tokens: ${tokens.input} in, ${tokens.output} out.`,
    `Steps: ${replayedSteps} replayed, ${freshSteps} fresh.`,
  ];
  const { start, end } = timeBounds(input);
  const span = spanMs(start, end);
  if (span !== undefined && span > 0) {
    const settled = counts.proven + counts.gaveUp;
    lines.push(`Mutants settled per hour: ${(settled / (span / MS_PER_HOUR)).toFixed(1)}.`);
  }
  return bullets(lines);
}

function verifyText(ledger: ReportInput["ledger"]): string {
  return ledger.ok ? "Verify: ok." : `Verify: broken at receipt ${ledger.brokenAt}.`;
}

function integrityLines(input: ReportInput): string[] {
  const { ledger } = input;
  if (!ledger.ok && ledger.brokenAt === undefined) {
    return bullets(["The ledger could not be read, so its length and head hash are unknown.", "Verify: failed."]);
  }
  const head = input.receipts[input.receipts.length - 1]?.hash ?? "none";
  return [
    ...bullets([`Ledger length: ${ledger.count}.`, `Head hash: ${head}.`, verifyText(ledger)]),
    "",
    "Compare this head hash with the one printed at the end of the run.",
  ];
}

export function buildReport(input: ReportInput): string {
  const lines = [
    "# Temper morning report",
    "",
    ...bullets(runFacts(input)),
    "",
    ...section("Result", resultLines(input)),
    ...section("Next steps", nextStepLines(input)),
    ...rerunSection(input),
    ...section("Proven tests", provenLines(input.summary)),
    ...section("Pull requests", pullLines(input.pulls)),
    ...section("Gave up", gaveUpLines(input.summary)),
    ...section("What went wrong", problemLines(input)),
    ...section("Cost", input.summary === null ? [NO_SUMMARY] : costLines(input, input.summary)),
    ...section("Record integrity", integrityLines(input)),
    ...section("Limits", [LIMITS]),
  ];
  return `${lines.join("\n")}\n`;
}
