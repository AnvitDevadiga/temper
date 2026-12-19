import type { Mutant, MutantStatus, MutationScore, Position } from "./types.js";

const STATUSES: readonly MutantStatus[] = [
  "Killed",
  "Survived",
  "NoCoverage",
  "Timeout",
  "CompileError",
  "RuntimeError",
  "Ignored",
  "Pending",
];

const EASY_MUTATORS = new Set([
  "ConditionalExpression",
  "EqualityOperator",
  "LogicalOperator",
  "ArithmeticOperator",
  "UnaryOperator",
  "UpdateOperator",
  "AssignmentOperator",
  "BooleanLiteral",
  "OptionalChaining",
  "MethodExpression",
  "Regex",
]);
const MEDIUM_MUTATORS = new Set(["ArrayDeclaration", "ObjectLiteral", "CallExpression"]);
const DEFAULT_WEIGHT = 3;

type Dict = Record<string, unknown>;

function isDict(value: unknown): value is Dict {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireDict(value: unknown, what: string): Dict {
  if (!isDict(value)) throw new Error(`${what} must be an object`);
  return value;
}

function requireString(value: unknown, what: string): string {
  if (typeof value !== "string") throw new Error(`${what} must be a string`);
  return value;
}

function parsePosition(value: unknown, what: string): Position {
  const pos = requireDict(value, what);
  const { line, column } = pos;
  if (!Number.isInteger(line) || !Number.isInteger(column) || (line as number) < 1 || (column as number) < 1) {
    throw new Error(`${what} must have positive integer line and column`);
  }
  return { line: line as number, column: column as number };
}

function parseStatus(value: unknown, what: string): MutantStatus {
  const status = STATUSES.find((s) => s === value);
  if (status === undefined) throw new Error(`${what} has unknown status ${JSON.stringify(value)}`);
  return status;
}

function offsetOf(lines: string[], pos: Position): number {
  const text = lines[pos.line - 1];
  if (text === undefined || pos.column > text.length + 1) {
    throw new Error(`position ${pos.line}:${pos.column} is outside the source`);
  }
  let offset = pos.column - 1;
  for (let i = 0; i < pos.line - 1; i++) offset += (lines[i] as string).length + 1;
  return offset;
}

function spanOf(source: string, start: Position, end: Position): [number, number] {
  const lines = source.split("\n");
  const from = offsetOf(lines, start);
  const to = offsetOf(lines, end);
  if (to < from) throw new Error(`span ${start.line}:${start.column}-${end.line}:${end.column} ends before it starts`);
  return [from, to];
}

function parseMutant(value: unknown, file: string, source: string): Mutant {
  const where = `mutant in ${file}`;
  const raw = requireDict(value, where);
  const id = requireString(raw["id"], `${where}: id`);
  const label = `mutant ${id} in ${file}`;
  const replacement = raw["replacement"] === undefined ? "" : requireString(raw["replacement"], `${label}: replacement`);
  const location = requireDict(raw["location"], `${label}: location`);
  const start = parsePosition(location["start"], `${label}: location.start`);
  const end = parsePosition(location["end"], `${label}: location.end`);
  const [from, to] = spanOf(source, start, end);
  return {
    id,
    file,
    mutator: requireString(raw["mutatorName"], `${label}: mutatorName`),
    replacement,
    start,
    end,
    status: parseStatus(raw["status"], label),
    original: source.slice(from, to),
  };
}

function parseFile(path: string, value: unknown): Mutant[] {
  const entry = requireDict(value, `file ${path}`);
  const source = entry["source"];
  if (typeof source !== "string") throw new Error(`file ${path} must have a string "source"`);
  const mutants = entry["mutants"];
  if (!Array.isArray(mutants)) throw new Error(`file ${path} must have a "mutants" array`);
  const file = path.replaceAll("\\", "/");
  return mutants.map((m) => parseMutant(m, file, source));
}

export function parseReport(report: unknown): Mutant[] {
  if (!isDict(report)) throw new Error("report must be an object");
  const files = report["files"];
  if (!isDict(files)) throw new Error('report must have a "files" object');
  return Object.entries(files).flatMap(([path, value]) => parseFile(path, value));
}

export function scoreOf(mutants: Mutant[]): MutationScore {
  const count = (status: MutantStatus): number => mutants.filter((m) => m.status === status).length;
  const killed = count("Killed");
  const timeout = count("Timeout");
  const survived = count("Survived");
  const noCoverage = count("NoCoverage");
  const valid = killed + timeout + survived + noCoverage;
  const score = valid === 0 ? 0 : Math.round(((killed + timeout) / valid) * 10_000) / 100;
  return { killed, timeout, survived, noCoverage, valid, score };
}

function isSurvivor(mutant: Mutant): boolean {
  return mutant.status === "Survived" || mutant.status === "NoCoverage";
}

export function survivors(mutants: Mutant[]): Mutant[] {
  return mutants.filter(isSurvivor);
}

function weightOf(mutator: string): number {
  if (EASY_MUTATORS.has(mutator)) return 1;
  if (MEDIUM_MUTATORS.has(mutator)) return 2;
  if (mutator === "StringLiteral") return 4;
  return DEFAULT_WEIGHT;
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

function compareMutants(a: Mutant, b: Mutant): number {
  return (
    weightOf(a.mutator) - weightOf(b.mutator) ||
    Number(a.status === "NoCoverage") - Number(b.status === "NoCoverage") ||
    compareStrings(a.file, b.file) ||
    a.start.line - b.start.line ||
    a.start.column - b.start.column ||
    compareStrings(a.id, b.id)
  );
}

export function rankSurvivors(mutants: Mutant[]): Mutant[] {
  return survivors(mutants).sort(compareMutants);
}

/** Raised when a mutant cannot be planted by pasting text without risking a different bug. */
export class UnsafeMutantError extends Error {}

// These mutators replace one operator inside a longer expression. Pasted as plain text, `a && b && c` with the
// first `&&` flipped would read `a || b && c`, which groups differently from the `(a || b) && c` that Stryker tests.
const NEEDS_PARENTHESES = new Set(["LogicalOperator", "ArithmeticOperator", "EqualityOperator"]);
const ENDS_AN_EXPRESSION = /[\w$)\]'"`]/;

// True when the span is the first thing on its line and the code before it could be joined to a "(".
function startsLineAfterExpression(source: string, from: number): boolean {
  let i = from - 1;
  while (i >= 0 && (source[i] === " " || source[i] === "\t")) i--;
  if (i >= 0 && source[i] !== "\n") return false;
  while (i >= 0 && /\s/.test(source[i] as string)) i--;
  return i >= 0 && ENDS_AN_EXPRESSION.test(source[i] as string);
}

function plantedText(source: string, from: number, mutant: Mutant): string {
  if (!NEEDS_PARENTHESES.has(mutant.mutator)) return mutant.replacement;
  if (startsLineAfterExpression(source, from)) {
    throw new UnsafeMutantError(
      `mutant ${mutant.id} in ${mutant.file} cannot be planted safely: a parenthesis at line ${mutant.start.line} would join the line before it`,
    );
  }
  return `(${mutant.replacement})`;
}

export function applyMutant(source: string, mutant: Mutant): string {
  const [from, to] = spanOf(source, mutant.start, mutant.end);
  if (source.slice(from, to) !== mutant.original) {
    throw new Error(`mutant ${mutant.id} in ${mutant.file} is stale: source no longer matches the report`);
  }
  return source.slice(0, from) + plantedText(source, from, mutant) + source.slice(to);
}
