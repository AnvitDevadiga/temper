# Task: close two test gaps for the repository formatter

You are working in the TypeScript repository in the current directory (Temper). Follow its existing test style exactly. Do not change anything under `src/`. Do not add dependencies. Do not run git commands. Do not commit.

## Gap 1: `{testFile}` twice in one argument

In `test/referee.test.ts`, inside `describe("judge: repository formatter", ...)`, add one test named `replaces every occurrence of {testFile} inside a single argument`. It uses the existing `nodeFormat` helper with a script that exits 0 only when `process.argv[1]` equals exactly `test/calc.test.ts:test/calc.test.ts` (and exits 1 otherwise), and passes the single argument `{testFile}:{testFile}`. Judge with `killingRunner()` and expect the verdict kind `proven`. Look at how the neighbouring test `replaces {testFile} in every argument and runs inside the repository` builds its request, so the test path is the same.

## Gap 2: the CLI must hand the configured formatter and checks to the Referee

In `test/cli.test.ts`, in `describe("judge", ...)`, next to the test `recovers, judges with the configured options, and records a proven receipt`, add two tests that use the same `run(cmd("judge", "--mutant", "m1", "--test", "test/a.test.ts"), {...})` pattern and capture the options the fake `judge` receives:

1. `passes the configured formatter and checks to the Referee`: the config file used for the run must contain, under `target`, a `format` of `{ "name": "prettier", "command": "prettier", "args": ["--write", "{testFile}"], "timeoutMs": 9000 }` and a `checks` list with one entry `{ "name": "types", "command": "tsc", "args": ["--noEmit", "{testFile}"] }`. Find in the file how the existing tests create their config and extend it (add a small optional parameter or write the config in the test, whichever matches the existing style with the least change). Assert with `toMatchObject` that the captured options contain `format: { name: "prettier", command: "prettier", args: ["--write", "{testFile}"], timeoutMs: 9000 }` and `checks: [{ name: "types", command: "tsc", args: ["--noEmit", "{testFile}"], timeoutMs: null }]`.
2. `gives the Referee no formatter and no checks when the config has none`: with the normal config, assert the captured options have `format` equal to `null` (use `toBeNull`) and `checks` equal to `[]`.

Run `npm run typecheck` and `npm test` and keep going until both pass. If you cannot run commands, say so in your final sentence.

## Final reply

One short sentence only.
