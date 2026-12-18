export type Sleep = (ms: number) => Promise<void>;

export const sleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function backoffMs(attempt: number, baseMs: number, maxMs: number): number {
  const exponent = Math.max(1, attempt) - 1;
  return Math.min(maxMs, baseMs * 2 ** exponent);
}
