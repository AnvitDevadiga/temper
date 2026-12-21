// Check why the Referee said "no tests ran on the mutant".
// For each such bug it plants the bug with Temper's own code into a clean clone of the target,
// then runs Jest on a test that only imports the changed file. If TypeScript refuses to compile
// the changed file, Jest reports "no tests" and the bug is counted as a compile error.
// Usage: node docs/no-tests-ran-check.mjs <clean-clone> <scout.json> <run-log>
// Run it from the Temper folder after `npm run build`. The clone must have its dependencies installed.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname, relative } from "node:path";
const { applyMutant } = await import(new URL("../dist/mutants.js", import.meta.url).href);

const [CLONE, SCOUT, RUN_LOG] = process.argv.slice(2);
if (!CLONE || !SCOUT || !RUN_LOG) throw new Error("usage: node docs/no-tests-ran-check.mjs <clean-clone> <scout.json> <run-log>");
const scout = JSON.parse(readFileSync(SCOUT, "utf8"));
const byId = new Map(scout.mutants.map((m) => [m.id, m]));
const log = readFileSync(RUN_LOG, "utf8").split("\n");
const ids = [...new Set(log.filter((l) => l.includes(" referee ") && l.includes("inconclusive") && l.includes("no tests ran"))
  .map((l) => /\[(\d+)-a/.exec(l)?.[1]).filter(Boolean))];
mkdirSync(join(CLONE, "test/mutants"), { recursive: true });
const tally = { compileError: 0, loadsFine: 0, refused: 0, other: 0 };
const codes = {};
const odd = [];
for (const id of ids) {
  const m = byId.get(id);
  const file = join(CLONE, m.file);
  const original = readFileSync(file, "utf8");
  const testPath = join(CLONE, "test/mutants", `diag-${id}.test.ts`);
  try {
    let mutated;
    try { mutated = applyMutant(original, m); } catch (e) { tally.refused++; continue; }
    writeFileSync(file, mutated);
    const rel = relative(dirname(testPath), file).replace(/\.ts$/, "");
    writeFileSync(testPath, `import * as mod from "${rel}";\nit("loads", () => { expect(mod).toBeDefined(); });\n`);
    const r = spawnSync("npx", ["jest", testPath, "--silent"], { cwd: CLONE, env: { ...process.env, TZ: "UTC" }, encoding: "utf8", timeout: 120000 });
    const out = ((r.stdout ?? "") + (r.stderr ?? "")).replace(/\u001b\[[0-9;]*m/g, "");
    const ts = [...out.matchAll(/error (TS\d+)/g)].map((x) => x[1]);
    if (ts.length > 0 || /error TS\d+/.test(out)) { tally.compileError++; for (const c of new Set(ts)) codes[c] = (codes[c] ?? 0) + 1; }
    else if (r.status === 0) { tally.loadsFine++; odd.push(`${id} ${m.file}:${m.start.line} loads fine`); }
    else { tally.other++; odd.push(`${id} ${m.file}:${m.start.line} other: ${out.split("\n").filter(Boolean).slice(-3).join(" | ").slice(0, 160)}`); }
  } finally {
    writeFileSync(file, original);
    rmSync(testPath, { force: true });
  }
}
console.log(`distinct mutants tested: ${ids.length}`);
console.log(JSON.stringify(tally));
console.log("TypeScript error codes:", JSON.stringify(codes));
for (const o of odd.slice(0, 10)) console.log("ODD:", o);
