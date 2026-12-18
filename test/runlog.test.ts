import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { RunLog, readLog } from "../src/runlog.js";

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "temper-runlog-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const fixedNow = (): Date => new Date("2026-01-02T03:04:05.000Z");

describe("RunLog", () => {
  it("writes a timestamp, a padded role and the message", async () => {
    const path = join(dir, "run.log");
    new RunLog(path, fixedNow).line("writer", "started");
    expect(await readFile(path, "utf8")).toBe("2026-01-02T03:04:05.000Z writer   started\n");
  });

  it("turns newlines and carriage returns into spaces", async () => {
    const path = join(dir, "run.log");
    new RunLog(path, fixedNow).line("judge", "a\nb\r\nc");
    expect(await readFile(path, "utf8")).toBe("2026-01-02T03:04:05.000Z judge    a b  c\n");
  });

  it("creates parent directories and appends each line", () => {
    const path = join(dir, "nested", "deep", "run.log");
    const log = new RunLog(path, fixedNow);
    log.line("a", "one");
    log.line("b", "two");
    expect(readLog(path)).toEqual([
      "2026-01-02T03:04:05.000Z a        one",
      "2026-01-02T03:04:05.000Z b        two",
    ]);
  });

  it("uses the current time when none is given", () => {
    const path = join(dir, "clock.log");
    new RunLog(path).line("x", "y");
    expect(readLog(path)[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\S+ +x +y$/);
  });
});

describe("readLog", () => {
  it("returns an empty list for a missing log", () => {
    expect(readLog(join(dir, "absent.log"))).toEqual([]);
  });
});
