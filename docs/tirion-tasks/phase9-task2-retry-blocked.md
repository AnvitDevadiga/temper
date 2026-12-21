# Task: let `temper publish` try blocked pull requests again

You are working in the TypeScript repository in the current directory (Temper, ESM, NodeNext). Follow its existing code and test style exactly. Do not add dependencies. Do not run git commands. Do not touch `README.md`, any `*.json` file, `docs/`, `runs/` or `dist/`. Only edit these files: `src/publish.ts`, `src/cli.ts`, `test/publish.test.ts`, `test/cli.test.ts`.

## Background

`temper publish` opens one pull request per proven test, waits for the checks, and merges when the required check passes. A pull request whose checks failed or timed out is recorded as `gate_failed` or `gate_timeout` and left open. The publisher saves every step in an Omega journal, so running `temper publish` again replays the old result and never checks the pull request again. In a real run two pull requests were blocked by outside errors (a GitHub 500 and a scanner crash) and passed when their checks were run again by hand. There is no way to ask Temper to look again. Add one.

## Change

1. In `src/publish.ts`, add an optional field `retryBlocked?: boolean` to `PublishOptions`. It is off by default, and nothing changes while it is off.
2. In `finishOne`, after the normal `m<id>-finish` epoch has been settled, if `ctx.options.retryBlocked === true` and the settled record's state is `gate_failed` or `gate_timeout`, run retry epochs. A retry epoch has the id `m<id>-retry<k>` for k = 1, 2, 3, and so on, and runs the same two steps as the finish epoch (the gate step and the merge step, built with the same helper functions and the `open` result you already have). Use this loop:
   - For k starting at 1, run the epoch `m<id>-retry<k>` and settle its result the same way the normal epoch is settled.
   - If the settled state is not `gate_failed` or `gate_timeout`, stop and use that result.
   - If the state is still blocked and the epoch was replayed from the journal, which means every step of its receipt has `replayed` equal to true, go on to k + 1.
   - If the state is still blocked and the epoch was run fresh now, stop and use that result.
   - Never go past k = 20. Stop there with the last result.
   - A finished retry epoch is replayed by the journal, so running the command again does not check it again. Only the first retry epoch that has not run yet checks the pull request again.
3. For every retry epoch that runs fresh, write one log line with the role `publisher`: `mutant <id> pull request #<number> on <branch>: retry <k>: <state>`. Do not write a line for replayed epochs.
4. Errors inside a retry must be handled the same way `finishOne` already handles them: the record becomes `error` with the message.
5. In `src/cli.ts`, add the flag `--retry-blocked` (a boolean, no value) to the options, the usage text (one line, in the same style as `--max-prs`, saying `check pull requests that were blocked again (publish)`), the `Flags` type and the publish handler, and pass it as `retryBlocked` to `runPublish`.

## Tests

Add tests in the existing style, using the existing fake exec helpers in `test/publish.test.ts`:

1. Without the option, running publish a second time after a blocked pull request replays it: still `gate_failed`, and `gh pr checks` is not called again.
2. With the option, a pull request that was `gate_failed` and whose check now passes is merged: the summary has `merged: 1` and `blocked: 0`, `gh pr merge` was called once for that pull request, no new pull request was created, and a log line with `retry 1` was written.
3. Running again with the option after that does nothing new: the result is replayed, no second merge, and no new log line.
4. With the option, a pull request that is still failing on the first retry stays `gate_failed` and is logged as `retry 1`. Running once more with the option and a passing check merges it, and the log line says `retry 2`.
5. A `gate_timeout` pull request is retried the same way.
6. In `test/cli.test.ts`: the flag `--retry-blocked` is accepted by `publish` and reaches `runPublish` as `retryBlocked: true`, and it is `false` or unset without the flag. Look at how the existing test for `--max-prs` does this.

Run `npm run typecheck` and `npm test` and keep going until both pass. If a test outside the files you may edit fails because of this change, say so in your final sentence instead of editing that file.

## Final reply

One short sentence only.
