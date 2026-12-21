# Task: stop retrying planted bugs that do not compile

You are working in the TypeScript repository in the current directory (Temper, ESM, NodeNext). Follow its existing code and test style exactly. Do not add dependencies. Do not run git commands. Do not touch `README.md`, any `*.json` file, `docs/`, `runs/` or `dist/`. Only edit these files: `src/types.ts`, `src/runner-jest.ts`, `src/verdict.ts`, `src/referee.ts`, `src/crew.ts`, `src/report.ts`, `test/runner-jest.test.ts`, `test/referee.test.ts`, `test/crew.test.ts`, `test/report.test.ts`.

## Background

Stryker plants bugs that keep the types valid. Temper's Referee plants them by editing source text, and some planted bugs make the target fail the TypeScript check. Jest then reports a failed test suite with zero tests. Today the Referee calls this `inconclusive` with the reason `no tests ran on the mutant`, and the crew retries the bug, which wastes a Writer call. In a real run this happened for 65 bugs, and 60 of them were TypeScript errors.

Jest's JSON report for such a bug looks like this (only the relevant fields):

```json
{
  "numTotalTests": 0, "numPassedTests": 0, "numFailedTests": 0, "numFailedTestSuites": 1, "success": false,
  "testResults": [
    {
      "status": "failed",
      "assertionResults": [],
      "message": "  ● Test suite failed to run\n\n    \u001b[96msrc/a.ts\u001b[0m:\u001b[93m37\u001b[0m:\u001b[93m64\u001b[0m - \u001b[91merror\u001b[0m\u001b[90m TS2345: \u001b[0mArgument of type 'X' is not assignable to parameter of type 'Y'."
    }
  ]
}
```

The message contains colour codes, so the text `error TS2345:` only appears after the colour codes are removed. Colour codes look like `\u001b[` followed by digits and semicolons and `m`.

## Change 1: detect it in the Jest runner

In `src/types.ts`, add an optional field to `RunResult`: `compileError?: boolean`, with this doc comment: `True when the test suite did not run because the code failed the TypeScript check.`

In `src/runner-jest.ts`, make `createJestRunner().run` always return `compileError` as a boolean. It is `true` only when the report has `numTotalTests` equal to 0 and at least one entry of `testResults` has `status` equal to `"failed"` and a string `message` that, after removing the colour codes, matches the regular expression `/\berror TS\d+:/`. In every other case, including a missing or unreadable report, it is `false`. Keep the existing counts logic unchanged. Keep the helper functions small and typed like the existing ones.

## Change 2: a named reason

In `src/verdict.ts`, export a constant: `export const DOES_NOT_COMPILE = "the planted bug does not compile, so no test can run on it";`

## Change 3: the Referee uses it

In `src/referee.ts`, in the function `decide`, replace the line that returns `no tests ran on the mutant` so that when `mutant.total === 0` it returns `outcome("inconclusive", DOES_NOT_COMPILE, runs)` if `mutant.compileError === true`, and the old reason `no tests ran on the mutant` otherwise. Do not change `originalProblem`: a test that runs no tests on the real code stays `broken_test`. Do not change the `RunSummary` or what is stored in the ledger.

## Change 4: the crew stops retrying

In `src/crew.ts`, in the exported function `decide`, right after the line that handles `judged.kind === "errored"`, add: when `judged.kind === "inconclusive"` and `judged.reason === DOES_NOT_COMPILE`, return `{ action: "gave_up", reason: judged.reason }` straight away, whatever the attempt number. Every other inconclusive verdict must behave as before (retry while `attempt < maxAttempts`).

## Change 5: the report shows it separately

In `src/report.ts`:

1. In `gaveUpRow`, use the label `cannot be planted` when `outcome.reason === DOES_NOT_COMPILE`. The other two labels stay as they are.
2. In `ledgerProblems`, add one more line when at least one receipt has `verdict.kind === "inconclusive"` and `verdict.reason === DOES_NOT_COMPILE`. The text is: `N judgment(s) was/were inconclusive because the planted bug does not compile, so no test can run on it. The crew does not retry these.` Use the existing `count` helper and the same singular and plural style as `noTestsRanLine`. Put it right after the existing "no tests ran" line. The existing "no tests ran" line must keep counting only the old reason, so old ledgers still report as before and nothing is counted twice.

## Tests

Add tests in the existing files, in the existing style:

1. `test/runner-jest.test.ts`: a Jest result file shaped like the example above gives `compileError: true`. A result file with a failed suite whose message has no TypeScript error (for example `Cannot find module './x'`) gives `false`. A normal passing result gives `false`. A missing result file gives `false`.
2. `test/referee.test.ts`: when the mutant run has `total: 0` and `compileError: true`, the verdict is `inconclusive` with the reason `DOES_NOT_COMPILE`. When `total` is 0 and `compileError` is not set, the reason is still `no tests ran on the mutant`. When the real-code run has `total: 0`, the verdict is still `broken_test`.
3. `test/crew.test.ts`: `decide` returns `gave_up` with that reason for an inconclusive `DOES_NOT_COMPILE` verdict at attempt 1 with `maxAttempts` 2, and still returns `retry_attempt` for another inconclusive reason at attempt 1.
4. `test/report.test.ts`: a gave-up outcome with that reason is labelled `cannot be planted`, and a ledger with 2 such receipts and 1 old `no tests ran` receipt gives both lines with the right counts.

Run `npm run typecheck` and `npm test` and keep going until both pass. If a test outside the files you may edit fails because of this change, say so in your final sentence instead of editing that file.

## Final reply

One short sentence only.
