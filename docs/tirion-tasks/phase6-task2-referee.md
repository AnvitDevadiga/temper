# Task: run the repository formatter in the Referee before a test is judged

You are working in the TypeScript repository in the current directory (Temper). Follow its existing style exactly. Do not add dependencies. Do not run git commands. Do not commit.

## Background

`TemperConfig.format` (already added in `src/config.ts`, type `RepoCheck | null`) is an optional command that rewrites a test file into the repository's house style, for example `prettier --write {testFile}`. The target repository's CI rejects badly formatted tests, so the Referee must format each test BEFORE it judges it. `{testFile}` in `args` is replaced by the test path, exactly as for `target.checks`. The command runs with `cwd` = the repo directory and `env` = `options.env`, with timeout `format.timeoutMs ?? options.timeoutMs`.

## What to change

1. `src/referee.ts`
   - Add `format: RepoCheck | null;` to `RefereeOptions`, after `checks`, with a one-line comment: a command that rewrites each test into the repository's style before it is judged.
   - Add `async function formatProblem(request, options): Promise<Outcome | null>`, next to `checkProblem` and written the same way (use `runCommand`, replace `{testFile}` with `request.testFile` in every arg):
     - `options.format === null` returns `null` without running anything.
     - the command cannot start (`spawnError` set) returns `outcome("inconclusive", \`formatter "<name>" could not start: <spawnError>\`)`.
     - it times out returns `outcome("inconclusive", \`formatter "<name>" timed out\`)`.
     - a non-zero exit returns `outcome("broken_test", \`the repository's formatter "<name>" failed on the test: <detail>\`)` where detail is `checkDetail(stdout, stderr)`.
     - success returns `null`.
   - Change `judge()` so the order is: `recover`, `pathProblem` (unchanged), THEN `formatProblem`, THEN read the test bytes and compute `testSha256`, THEN if the formatter returned an outcome return `verdictOf(thatOutcome, testSha256)`, THEN the cheat check, THEN `evaluate` (unchanged). The important rule: `testSha256` in the verdict must be the hash of the file AS IT IS ON DISK AFTER formatting, because that is what will be published. If the formatter failed and the file cannot be read afterwards, keep the existing behaviour for unreadable files (do not invent new handling; if the existing code would throw, let it throw the same way).
   - Do not change `evaluate`, `checkProblem`, `runBoth` or the scope guard. The formatter runs before the scope guard's first check inside `evaluate`, so a formatter that touches files outside the allowed test directory is still rejected by the existing scope guard.
2. `src/cli.ts`: where the Referee options are built from the config (it passes `checks: config.checks`), also pass `format: config.format`.
3. Fix every other place that builds `RefereeOptions` (for example the `optionsFor` helper in `test/referee.test.ts` and fixtures in other test files) by adding `format: null`. Find them with `npm run typecheck`.
4. Tests in `test/referee.test.ts`: add `describe("judge: repository formatter", ...)` after the "judge: repository checks" suite, in the same style (reuse its helpers such as `nodeCheck`, `requestFor`, `optionsFor`, `killingRunner`, `passingRunner`, `fx`). Cover at least:
   - `format: null` behaves as before (verdict `proven` with a killing runner).
   - a formatter that rewrites the test file (use `process.execPath` with `-e` and the file path passed through `{testFile}`; for example it appends a comment line) and then the judge runs on the rewritten bytes: assert the verdict is `proven` AND that `verdict.testSha256` equals the sha256 of the file content on disk after judging (use `node:crypto`).
   - the same test but the formatter makes no change: `testSha256` equals the hash of the original content.
   - a formatter that exits 1 and prints a message: verdict `broken_test`, the reason contains `the repository's formatter "<name>" failed on the test` and the printed message, the test runner was never called (`fx.snapshots` has length 0), and the source file is intact (`expectSourceIntact`).
   - a formatter that cannot start (nonexistent command): verdict `inconclusive`, reason contains `could not start`.
   - a formatter that times out (a small `timeoutMs` in the format and a script that sleeps): verdict `inconclusive`, reason contains `timed out`, and the whole judge call takes under 5000 ms.
   - `{testFile}` is replaced in every argument, and the command runs with cwd equal to the repo directory (print `process.cwd()` and compare through `realpath`, as the existing checks cwd test does).
   - the formatter runs BEFORE the checks: a check that reads the test file and fails unless it contains the text the formatter added.
   - a formatter that creates a file outside the allowed test directory: verdict `rejected` with the existing "outside" reason.
   - the cheat guard still applies after formatting: a formatter that appends a line reading the source file text (use the same kind of text the existing cheat tests use) gives a `rejected` verdict.
5. Run `npm run typecheck` and `npm test`. If you are able to run commands, keep going until both pass. If you cannot run commands, say so in your final sentence and do your best by reading the code.

## Final reply

One short sentence only.
