/** A 1-based position in a source file. As an end position, `column` is exclusive. */
export interface Position {
  line: number;
  column: number;
}

export type MutantStatus =
  | "Killed"
  | "Survived"
  | "NoCoverage"
  | "Timeout"
  | "CompileError"
  | "RuntimeError"
  | "Ignored"
  | "Pending";

/** One planted bug, read from a Stryker report. */
export interface Mutant {
  /** Stryker id, unique within one report. */
  id: string;
  /** Path relative to the target repo root, with forward slashes. */
  file: string;
  mutator: string;
  /** Text that replaces the source between `start` and `end`. */
  replacement: string;
  start: Position;
  end: Position;
  status: MutantStatus;
  /** The source text between `start` and `end`. */
  original: string;
}

export interface MutationScore {
  killed: number;
  timeout: number;
  survived: number;
  noCoverage: number;
  /** Mutants that compiled and ran: killed + timeout + survived + noCoverage. */
  valid: number;
  /** Percent of valid mutants the tests caught, rounded to two decimals. */
  score: number;
}

/** What one test run reported. */
export interface RunResult {
  exitCode: number | null;
  timedOut: boolean;
  passed: number;
  failed: number;
  total: number;
  passedNames: string[];
  failedNames: string[];
  /** True when the test suite did not run because the code failed the TypeScript check. */
  compileError?: boolean;
  durationMs: number;
}

export interface RunRequest {
  /** Directory to run in: the target repo root. */
  cwd: string;
  /** Test file path relative to `cwd`. */
  testFile: string;
  env: Record<string, string>;
  timeoutMs: number;
}

/** Runs one test file and reports structured results. */
export interface TestRunner {
  run(request: RunRequest): Promise<RunResult>;
}

export type VerdictKind =
  | "proven" //       passes on the real code, fails on the mutant
  | "not_killing" //  passes on the real code and on the mutant
  | "broken_test" //  fails on the real code, or runs no tests
  | "inconclusive" // timeout, crash, or unreadable runner output
  | "rejected"; //    the change touched files it must not touch

/** A command the target repo itself uses to judge a test file, such as a type check. */
export interface RepoCheck {
  name: string;
  command: string;
  /** Arguments. "{testFile}" is replaced with the test path relative to the repo root. */
  args: string[];
  /** Time limit for this check; null means the same limit as a test run. */
  timeoutMs: number | null;
}

export interface RunSummary {
  passed: number;
  failed: number;
  total: number;
  timedOut: boolean;
  durationMs: number;
}

declare const issuedByReferee: unique symbol;

/** A judgement about one test and one mutant. Only the Referee can create one. */
export interface Verdict {
  readonly [issuedByReferee]: true;
  kind: VerdictKind;
  reason: string;
  mutantId: string;
  mutantFile: string;
  mutantLine: number;
  mutator: string;
  testFile: string;
  /** SHA-256 of the test file contents that were judged. */
  testSha256: string;
  /** Names of tests that passed on the real code and failed on the mutant. */
  killedBy: string[];
  onOriginal: RunSummary | null;
  onMutant: RunSummary | null;
  startedAt: string;
  durationMs: number;
}

/** A verdict as stored on disk, without the in-memory stamp. */
export type VerdictFields = Omit<Verdict, typeof issuedByReferee>;

/** A verdict plus its place in the tamper-evident chain. */
export interface Receipt {
  seq: number;
  ts: string;
  runId: string;
  verdict: VerdictFields;
  prevHash: string;
  hash: string;
}
