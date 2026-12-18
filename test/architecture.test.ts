import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(import.meta.dirname, "..", "src");
const ALLOWED = ["referee.ts", "verdict.ts"];

describe("architecture", () => {
  it("lets only verdict.ts and referee.ts mention issueVerdict", () => {
    const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"));
    expect(files).toContain("verdict.ts");
    const mentioning = files
      .filter((f) => /\bissueVerdict\b/.test(readFileSync(join(SRC, f), "utf8")))
      .map((f) => f.replaceAll("\\", "/"));
    expect(mentioning.filter((f) => !ALLOWED.includes(f))).toEqual([]);
  });
});
