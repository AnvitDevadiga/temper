import { createHash } from "node:crypto";
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, statSync, truncateSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import type { Receipt, Verdict } from "./types.js";

const GENESIS_HASH = "0".repeat(64);

interface LoadedLedger {
  receipts: Receipt[];
  /** Bytes of the file that hold intact receipts; anything after is a torn tail. */
  validBytes: number;
  /** True when the last intact receipt has no trailing newline. */
  unterminated: boolean;
}

function compareKeys(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (typeof value !== "object" || value === null) return value;
  const entries = Object.entries(value).sort(([a], [b]) => compareKeys(a, b));
  return Object.fromEntries(entries.map(([key, inner]) => [key, canonicalize(inner)]));
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value));
}

function hashReceipt(receipt: Omit<Receipt, "hash">): string {
  const { seq, ts, runId, verdict, prevHash } = receipt;
  return createHash("sha256").update(canonicalJson({ seq, ts, runId, verdict, prevHash })).digest("hex");
}

function tryParse(line: string): Receipt | undefined {
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Receipt) : undefined;
  } catch {
    return undefined;
  }
}

function parseComplete(line: string, lineNumber: number): Receipt {
  const receipt = tryParse(line);
  if (receipt === undefined) throw new Error(`ledger line ${lineNumber} is not a valid receipt`);
  return receipt;
}

function parseLedger(text: string): LoadedLedger {
  const lines = text.split("\n");
  const tail = lines.pop() as string;
  const receipts = lines.map((line, index) => parseComplete(line, index + 1));
  const tailReceipt = tail === "" ? undefined : tryParse(tail);
  if (tailReceipt) receipts.push(tailReceipt);
  const validText = tail === "" || tailReceipt ? text : text.slice(0, text.length - tail.length);
  return { receipts, validBytes: Buffer.byteLength(validText), unterminated: tailReceipt !== undefined };
}

export class Ledger {
  constructor(private readonly filePath: string) {}

  append(verdict: Verdict, runId: string, now: Date = new Date()): Receipt {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const { receipts, validBytes, unterminated } = this.load();
    if (existsSync(this.filePath) && statSync(this.filePath).size > validBytes) {
      truncateSync(this.filePath, validBytes);
    }
    const last = receipts[receipts.length - 1];
    const body = {
      seq: (last?.seq ?? 0) + 1,
      ts: now.toISOString(),
      runId,
      verdict,
      prevHash: last?.hash ?? GENESIS_HASH,
    };
    const receipt: Receipt = { ...body, hash: hashReceipt(body) };
    this.writeDurably(`${unterminated ? "\n" : ""}${JSON.stringify(receipt)}\n`);
    return receipt;
  }

  read(): Receipt[] {
    return this.load().receipts;
  }

  verify(): { ok: boolean; count: number; brokenAt?: number } {
    const receipts = this.read();
    let prevHash = GENESIS_HASH;
    for (const [index, receipt] of receipts.entries()) {
      const { hash, ...body } = receipt;
      if (receipt.seq !== index + 1 || receipt.prevHash !== prevHash || hashReceipt(body) !== hash) {
        return { ok: false, count: receipts.length, brokenAt: index + 1 };
      }
      prevHash = hash;
    }
    return { ok: true, count: receipts.length };
  }

  private load(): LoadedLedger {
    if (!existsSync(this.filePath)) return { receipts: [], validBytes: 0, unterminated: false };
    return parseLedger(readFileSync(this.filePath, "utf8"));
  }

  private writeDurably(text: string): void {
    const fd = openSync(this.filePath, "a");
    try {
      writeSync(fd, text);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }
}
