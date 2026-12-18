import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Ledger } from "../src/ledger.js";
import { issueVerdict } from "../src/verdict.js";

const ZEROS = "0".repeat(64);
const NOW = new Date("2026-03-04T05:06:07.000Z");

function verdict(id: string) {
  return issueVerdict({
    kind: "proven",
    reason: "ok",
    mutantId: id,
    mutantFile: "src/a.ts",
    mutantLine: 1,
    mutator: "BooleanLiteral",
    testFile: "test/a.test.ts",
    testSha256: "cd".repeat(32),
    killedBy: ["t"],
    onOriginal: null,
    onMutant: null,
    startedAt: NOW.toISOString(),
    durationMs: 1,
  });
}

let dir: string;
let file: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "temper-ledger-"));
  file = join(dir, "nested", "deeper", "ledger.jsonl");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("Ledger", () => {
  it("reads an empty ledger when the file is missing", () => {
    const ledger = new Ledger(file);
    expect(ledger.read()).toEqual([]);
    expect(ledger.verify()).toEqual({ ok: true, count: 0 });
  });

  it("chains receipts and creates parent directories", () => {
    const ledger = new Ledger(file);
    const first = ledger.append(verdict("1"), "run-a", NOW);
    const second = ledger.append(verdict("2"), "run-a", NOW);
    expect(first.seq).toBe(1);
    expect(first.prevHash).toBe(ZEROS);
    expect(first.ts).toBe("2026-03-04T05:06:07.000Z");
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(second.seq).toBe(2);
    expect(second.prevHash).toBe(first.hash);
    expect(ledger.read()).toEqual([first, second]);
    expect(ledger.verify()).toEqual({ ok: true, count: 2 });
    expect(readFileSync(file, "utf8").split("\n")).toHaveLength(3);
  });

  it("defaults the timestamp to the current time", () => {
    const before = Date.now();
    const receipt = new Ledger(file).append(verdict("1"), "run");
    expect(Date.parse(receipt.ts)).toBeGreaterThanOrEqual(before);
  });

  it("hashes the canonical JSON regardless of key order", () => {
    const a = new Ledger(join(dir, "a.jsonl")).append(verdict("1"), "run", NOW);
    const reordered = JSON.parse(JSON.stringify(verdict("1"), Object.keys(verdict("1")).reverse()));
    const b = new Ledger(join(dir, "b.jsonl")).append(reordered, "run", NOW);
    expect(b.hash).toBe(a.hash);
  });

  it("detects a tampered verdict and reports the first bad seq", () => {
    const ledger = new Ledger(file);
    for (const id of ["1", "2", "3"]) ledger.append(verdict(id), "run", NOW);
    const lines = readFileSync(file, "utf8").split("\n");
    lines[1] = (lines[1] as string).replace('"kind":"proven"', '"kind":"not_killing"');
    writeFileSync(file, lines.join("\n"));
    expect(ledger.verify()).toEqual({ ok: false, count: 3, brokenAt: 2 });
  });

  it("detects a removed receipt", () => {
    const ledger = new Ledger(file);
    for (const id of ["1", "2", "3"]) ledger.append(verdict(id), "run", NOW);
    const lines = readFileSync(file, "utf8").split("\n");
    writeFileSync(file, [lines[0], lines[2], ""].join("\n"));
    expect(ledger.verify()).toEqual({ ok: false, count: 2, brokenAt: 2 });
  });

  it("detects a broken prevHash even when the receipt hash is consistent", () => {
    const ledger = new Ledger(file);
    ledger.append(verdict("1"), "run", NOW);
    ledger.append(verdict("2"), "run", NOW);
    const lines = readFileSync(file, "utf8").split("\n");
    const second = JSON.parse(lines[1] as string);
    second.prevHash = "f".repeat(64);
    writeFileSync(file, `${lines[0]}\n${JSON.stringify(second)}\n`);
    expect(ledger.verify()).toEqual({ ok: false, count: 2, brokenAt: 2 });
  });

  it("ignores a torn tail on read and drops it on the next append", () => {
    const ledger = new Ledger(file);
    const first = ledger.append(verdict("1"), "run", NOW);
    appendFileSync(file, '{"seq":2,"ts":"2026-');
    expect(ledger.read()).toEqual([first]);
    expect(ledger.verify()).toEqual({ ok: true, count: 1 });
    const second = ledger.append(verdict("2"), "run", NOW);
    expect(second.seq).toBe(2);
    expect(second.prevHash).toBe(first.hash);
    expect(readFileSync(file, "utf8")).not.toContain('"ts":"2026-"');
    expect(ledger.read()).toEqual([first, second]);
    expect(ledger.verify()).toEqual({ ok: true, count: 2 });
  });

  it("drops a torn tail that holds multi-byte characters", () => {
    const ledger = new Ledger(file);
    const first = ledger.append(verdict("1"), "run", NOW);
    appendFileSync(file, '{"reason":"héllo ✓');
    const second = ledger.append(verdict("2"), "run", NOW);
    expect(ledger.read()).toEqual([first, second]);
    expect(ledger.verify().ok).toBe(true);
  });

  it("treats a torn first line as an empty ledger", () => {
    const ledger = new Ledger(file);
    ledger.append(verdict("1"), "run", NOW);
    writeFileSync(file, '{"seq":1');
    expect(ledger.read()).toEqual([]);
    const receipt = ledger.append(verdict("2"), "run", NOW);
    expect(receipt.seq).toBe(1);
    expect(receipt.prevHash).toBe(ZEROS);
    expect(readFileSync(file, "utf8").split("\n")).toHaveLength(2);
  });

  it("keeps an intact last receipt that lacks a trailing newline", () => {
    const ledger = new Ledger(file);
    const first = ledger.append(verdict("1"), "run", NOW);
    writeFileSync(file, JSON.stringify(first));
    expect(ledger.read()).toEqual([first]);
    const second = ledger.append(verdict("2"), "run", NOW);
    expect(ledger.read()).toEqual([first, second]);
    expect(ledger.verify()).toEqual({ ok: true, count: 2 });
  });

  it("treats a non-receipt tail as torn", () => {
    const ledger = new Ledger(file);
    const first = ledger.append(verdict("1"), "run", NOW);
    appendFileSync(file, "12");
    expect(ledger.read()).toEqual([first]);
  });

  it("throws with the line number for an invalid line that is not the torn tail", () => {
    const ledger = new Ledger(file);
    ledger.append(verdict("1"), "run", NOW);
    ledger.append(verdict("2"), "run", NOW);
    const lines = readFileSync(file, "utf8").split("\n");
    writeFileSync(file, [lines[0], "not json", lines[1], ""].join("\n"));
    expect(() => ledger.read()).toThrow(/line 2/);
  });

  it("throws when a terminated last line is invalid", () => {
    const ledger = new Ledger(file);
    ledger.append(verdict("1"), "run", NOW);
    appendFileSync(file, "garbage\n");
    expect(() => ledger.read()).toThrow(/line 2/);
    expect(() => ledger.append(verdict("2"), "run", NOW)).toThrow(/line 2/);
  });

  it("throws when a line is valid JSON but not an object", () => {
    const ledger = new Ledger(file);
    ledger.append(verdict("1"), "run", NOW);
    appendFileSync(file, "[1]\n");
    expect(() => ledger.read()).toThrow(/line 2/);
  });

  it("lets a second instance continue an existing chain", () => {
    const first = new Ledger(file).append(verdict("1"), "run-a", NOW);
    const other = new Ledger(file);
    const second = other.append(verdict("2"), "run-b", NOW);
    expect(second.seq).toBe(2);
    expect(second.prevHash).toBe(first.hash);
    expect(new Ledger(file).verify()).toEqual({ ok: true, count: 2 });
  });
});
