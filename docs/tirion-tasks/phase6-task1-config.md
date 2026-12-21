# Task: add an optional `target.format` setting to the Temper config

You are working in the TypeScript repository in the current directory (Temper). Follow its existing style exactly. Do not add dependencies. Do not run git commands. Do not commit.

## Background

`target.checks` is an optional list of repository commands the Referee runs on each test file before judging it. We now add a second optional setting, `target.format`: ONE command that rewrites the test file into the repository's house style (for example `prettier --write {testFile}`). It has the same shape as one check: `name`, `command`, `args` (strings, where `{testFile}` is replaced by the test path), and an optional `timeoutMs`.

## What to change (config only)

1. `src/config.ts`
   - Add `format: RepoCheck | null;` to the `TemperConfig` interface, directly after `checks`, with a one-line comment saying it is the repository's formatter, run on each test before it is judged.
   - Change `parseCheck(value, index)` so it takes a label string instead of an index: `parseCheck(value: unknown, label: string)`. Inside it, remove the line that builds the label from the index. `parseChecks` must call it as `value.map((entry, index) => parseCheck(entry, \`target.checks[${index}]\`))` (keep the arrow function; passing `parseCheck` directly to `.map` is flagged by a lint rule). Every existing error message must stay exactly the same.
   - Add `parseFormat(value: unknown): RepoCheck | null`: `undefined` or `null` gives `null`; anything else goes through `parseCheck(value, "target.format")`.
   - In the place where `checks: parseChecks(target["checks"])` is set, add `format: parseFormat(target["format"])` right after it.
2. Do NOT touch `src/referee.ts`, `src/cli.ts` or `src/types.ts`. Another task does that.
3. Tests in `test/config.test.ts`
   - Every place in the test files that builds a complete `TemperConfig` object, or compares a whole parsed config, needs `format: null` next to `checks`. Find them with the type checker (`npm run typecheck`) and by searching for `checks:` in `test/`.
   - Add a new `describe("target.format", ...)` block next to the existing checks tests, in the same style, covering: absent gives `null`; explicit `null` gives `null`; a valid format is returned with `timeoutMs: null` when no timeout is given; a valid format with `timeoutMs: 5000` keeps it; error messages: `target.format.command must be a non-empty string` style messages exactly as `requireString` produces for `target.format.command` and `target.format.name`; `target.format.args must be an array of strings` (for a missing args, a non-array, and an array containing a number); `target.format.timeoutMs must be a positive integer` (for 0, -1, 1.5 and "5"); and a non-object value such as `"prettier"` or `[]` is rejected (use the same message style the existing checks tests expect for a non-object entry, with the label `target.format`).
4. Run `npm run typecheck` and `npm test`. If you are able to run commands, keep going until both pass. If you cannot run commands, say so in your final sentence and make your best effort by reading the code.

## Final reply

One short sentence only.
