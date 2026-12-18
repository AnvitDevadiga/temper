import { describe, expect, it } from "vitest";
import { backoffMs, sleep } from "../src/pacing.js";

describe("backoffMs", () => {
  it("doubles the base on each attempt", () => {
    expect([1, 2, 3, 4].map((n) => backoffMs(n, 1000, 1_000_000))).toEqual([1000, 2000, 4000, 8000]);
  });

  it("never exceeds the maximum", () => {
    expect(backoffMs(10, 1000, 5000)).toBe(5000);
  });

  it("treats an attempt below 1 as the first attempt", () => {
    expect(backoffMs(0, 1000, 5000)).toBe(1000);
    expect(backoffMs(-3, 1000, 5000)).toBe(1000);
  });
});

describe("sleep", () => {
  it("resolves after the delay", async () => {
    const started = Date.now();
    await sleep(20);
    expect(Date.now() - started).toBeGreaterThanOrEqual(15);
  });
});
