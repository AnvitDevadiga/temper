# Task: log one line for each pull request the publisher opens

You are working in the TypeScript repository in the current directory (Temper). Follow its existing code and test style exactly. Only edit `src/publish.ts` and `test/publish.test.ts`. Do not add dependencies. Do not run git commands. Small functions, no nested ternaries, no dead code, no comments that restate the code, no emoji.

## Background

The publisher opens every pull request first and then gates and merges each one. During the opening pass it writes nothing to the run log, so a long opening pass shows up as a gap in the log. Add one log line each time a pull request is really created.

## Change

In `src/publish.ts`, in `openBranchPull`, when the last return runs (a new pull request was created by `createPull`), write one line with `ctx.options.log.line("publisher", ...)` before returning. The text must be exactly `mutant ${item.outcome.mutantId} pull request #${number} on ${branch}: opened` where `number` is the pull request number of the new pull request. Do not log when an existing open or merged pull request is reused. Because the log call sits inside the open step, it must not run when the step is replayed from the journal. Check how `createPull` and `openedPull` return the number and keep the change small (extract a helper if the function would get long).

## Tests

In `test/publish.test.ts`, in the describe block `runPublish: records and logs` (or next to it), add tests that:

1. a fresh run that creates two pull requests writes two log lines ending in `: opened`, one per created pull request, with the right mutant ids, branch names and numbers
2. a pull request that already exists (reused) writes no `: opened` line
3. a second run over the same state (the journal replays the open step) writes no new `: opened` lines

Use the file's existing fakes and `readLog`. Run `npm run typecheck` and `npm test` and keep going until both pass. If you cannot run commands, say so in your final sentence.

## Final reply

One short sentence only.
