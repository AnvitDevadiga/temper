# Task: stop the report calling unmerged tests "disagreements", and add a Next steps section

You are working in the TypeScript repository in the current directory (Temper). Follow its existing code and test style exactly. Only edit `src/report.ts` and `test/report.test.ts`. Do not add dependencies. Do not run git commands. Small functions (under 40 lines), no nested ternaries, no dead code, no comments that restate the code, no emoji.

## Background

The morning report has a section "Checked by an independent re-run" (`rerunLines` and `rerunSection` in `src/report.ts`). It lists every proven mutant that still survives the re-run as "the Referee proved it, the re-run disagrees". That is wrong when the test was never merged: the re-run only measures merged tests, so an unmerged test cannot be confirmed. The pull request records are in `input.pulls` (type `Pulls`, each `PullRecord` has `mutantId` and `state`; a test counts as merged when its record has `state === "merged"`).

## Change 1: only merged tests can disagree

Change `rerunLines` to also take `pulls: Pulls | null` (pass `input.pulls` from `rerunSection`).

- When `pulls` is `null`, behave exactly as today (every existing test must keep passing unchanged).
- When `pulls` is not null, a proven mutant is "measured" only if some record in `pulls.records` has the same `mutantId` and `state === "merged"`. Use only the measured mutants for the confirmed count and for the disagreement lines. The first bullet becomes `Confirmed by the re-run: ${confirmed} of ${count(measured.length, "merged proven mutant")}.` and the disagreement bullets keep their existing text.
- If any proven mutants are not measured, add one more bullet after the first one: `Not part of the re-run: ${count(n, "proven mutant")} not merged, so the re-run did not include ${n === 1 ? "its test" : "their tests"}.` Write that wording as a small helper, not a nested ternary.

## Change 2: a Next steps section

Add a section titled `Next steps`, placed directly after the `Result` section and before the re-run section, built by a new function `nextStepLines(input: ReportInput): string[]`. It returns bullets, in this order, only for the ones that apply:

1. Proven tests that were not merged. Count `proven` outcomes (from `input.summary`, state `"proven"`) minus those with a `merged` record. If `input.pulls` is `null` and there is at least one proven outcome, use: `No pull requests were opened for ${count(p, "proven test")}. Run temper publish.` If `input.pulls` is not null and the difference n is above 0, use: `${count(n, "proven test")} not merged. Run temper publish again to open and merge ${n === 1 ? "it" : "them"}.` (again, no nested ternary).
2. Pull requests left blocked or open: records with state `gate_failed` or `gate_timeout` or `open_gate_passed`. If there are any, use: `${count(k, "pull request")} blocked or left open: #12, #15.` listing at most 5 numbers (skip records whose `prNumber` is null), then ` and ${k - 5} more` if there are more.
3. Mutants not reached: if `summary.remaining` is above 0, use `${count(r, "mutant")} not reached. Run the crew again to try ${r === 1 ? "it" : "them"}.`

If none apply, the section has the single bullet `Nothing needs action.` If `input.summary` is `null`, return the single bullet `No crew summary was written, so this is not known.` (use the existing `NO_SUMMARY` constant).

## Change 3: say when "no tests ran"

In the "What went wrong" lines (`problemLines` / `ledgerProblems`), after the existing line about ledger verdicts other than proven, add one bullet when at least one receipt in `input.receipts` has `verdict.kind === "inconclusive"` and a `verdict.reason` containing `no tests ran`: `${count(n, "judgment")} were inconclusive because no tests ran on the planted bug. This often means the planted bug does not compile, so no test can run.` Use `was` instead of `were` when n is 1 (small helper, no nested ternary). Check the shape of `Receipt` and `Verdict` in `src/types.ts` first.

## Tests

In `test/report.test.ts`, add tests for each change, using the file's existing helpers (`input`, `summary`, `receiptOf` and the pull fixtures already used there; add small helpers if needed):

- an unmerged proven mutant that survives the re-run is not listed as a disagreement and produces the `Not part of the re-run` bullet
- a merged proven mutant that survives the re-run is still listed as a disagreement
- with `pulls: null` the old behaviour is unchanged
- the Next steps section for each of: unmerged proven tests, blocked pull requests (including the "and N more" case with 7 blocked), unreached mutants, nothing to do, and a null summary
- the "no tests ran" bullet appears for inconclusive receipts with that reason and not for other inconclusive reasons

Run `npm run typecheck` and `npm test` and keep going until both pass. Keep line coverage of `src/report.ts` at or above 95 percent (`npx vitest run --coverage`). If you cannot run commands, say so in your final sentence.

## Final reply

One short sentence only.
