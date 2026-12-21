# Tirion build record

Temper was built by giving task files to Tirion and checking what it wrote. This page lists those tasks so the claim can be checked.

## How a task ran

`docs/tirion-tasks/run-tirion.sh <task-file> <model>` starts `tirion` without a screen, on a Claude Pro plan, inside the Temper folder. Tirion may write only inside the workspace and may not ask questions. Each task file says which files to create and asks Tirion to run the type check and the tests until they pass. Claude Code then ran the type check, the tests and the build again on its own.

## The tasks

21 task files are kept in `docs/tirion-tasks/`: 15 ran on Claude Haiku 5.5 and 6 on Claude Sonnet 5.5.

| Task file | Date | Model | Files the task names |
|---|---|---|---|
| `a-core.txt` | 2026-12-18 | Sonnet 5.5 | `src/ledger.ts`, `src/mutants.ts`, `src/referee.ts`, `src/verdict.ts` |
| `b-referee.txt` | 2026-12-18 | Sonnet 5.5 | `src/exec.ts`, `src/mutants.ts`, `src/referee.ts`, `src/runner-jest.ts`, `src/verdict.ts` |
| `c1-scout.txt` | 2026-12-18 | Haiku 5.5 | `src/config.ts`, `src/exec.ts`, `src/mutants.ts`, `src/scout.ts` |
| `c2-cli.txt` | 2026-12-18 | Haiku 5.5 | `src/cli.ts` |
| `d1-writer.txt` | 2026-12-18 | Haiku 5.5 | `src/exec.ts`, `src/mutants.ts`, `src/pacing.ts`, `src/referee.ts`, `src/runlog.ts`, `src/scout.ts`, `src/stray.ts`, `src/writer.ts` |
| `d2-crew.txt` | 2026-12-18 | Haiku 5.5 | `src/cli.ts`, `src/config.ts`, `src/crew.ts`, `src/ledger.ts`, `src/mutants.ts`, `src/pacing.ts`, `src/referee.ts`, `src/runlog.ts`, `src/stray.ts`, `src/writer.ts` |
| `d3-cli-run.txt` | 2026-12-18 | Haiku 5.5 | `scripts/overnight.sh`, `scripts/pull-the-plug.mjs`, `src/cli.ts`, `src/config.ts`, `src/crew.ts`, `src/ledger.ts`, `src/referee.ts`, `src/runlog.ts`, `src/runner-jest.ts`, `src/scout.ts`, `src/writer.ts` |
| `d3a-cli.txt` | 2026-12-18 | Haiku 5.5 | `src/cli.ts`, `src/config.ts`, `src/crew.ts`, `src/ledger.ts`, `src/referee.ts`, `src/runlog.ts`, `src/runner-jest.ts`, `src/writer.ts` |
| `d4-report.txt` | 2026-12-18 | Haiku 5.5 | `src/cli.ts`, `src/crew.ts`, `src/ledger.ts`, `src/report.ts`, `src/runlog.ts`, `src/scout.ts` |
| `d5a-publish.txt` | 2026-12-18 | Haiku 5.5 | `src/cli.ts`, `src/config.ts`, `src/crew.ts`, `src/exec.ts`, `src/ledger.ts`, `src/pacing.ts`, `src/publish.ts`, `src/runlog.ts` |
| `d5b-publish-tests.txt` | 2026-12-18 | Haiku 5.5 | `src/config.ts`, `src/exec.ts`, `src/publish.ts` |
| `d5d-publish-cli.txt` | 2026-12-18 | Haiku 5.5 | `src/cli.ts`, `src/publish.ts`, `src/report.ts` |
| `p4a-checks-tests.txt` | 2026-12-19 | Haiku 5.5 | `src/config.ts`, `src/referee.ts` |
| `phase6-task1-config.md` | 2026-12-20 | Haiku 5.5 | `src/cli.ts`, `src/config.ts`, `src/referee.ts` |
| `phase6-task2-referee.md` | 2026-12-20 | Sonnet 5.5 | `src/cli.ts`, `src/config.ts`, `src/referee.ts` |
| `phase6-task3-gaps.md` | 2026-12-20 | Haiku 5.5 | tests only |
| `phase7-task1-report.md` | 2026-12-21 | Sonnet 5.5 | `src/report.ts` |
| `phase7-task2-publish-log.md` | 2026-12-21 | Haiku 5.5 | `src/publish.ts` |
| `phase7-task3-merge-default.md` | 2026-12-21 | Haiku 5.5 | `src/config.ts` |
| `phase9-task1-compile-error.md` | 2026-12-21 | Sonnet 5.5 | `src/types.ts`, `src/runner-jest.ts`, `src/verdict.ts`, `src/referee.ts`, `src/crew.ts`, `src/report.ts` |
| `phase9-task2-retry-blocked.md` | 2026-12-21 | Sonnet 5.5 | `src/publish.ts`, `src/cli.ts` |

The files a task names include files it had to read as well as files it had to create or change.

## What is and is not recorded

- Tirion keeps its own record of every session. It lists 24 sessions for this repository, 18 on Claude Haiku 5.5 and 6 on Claude Sonnet 5.5, all in build mode. [Tirion sessions](tirion-sessions.md) has the table, with start time, model, tokens, write calls and the task file of each session. The table is made by `extract-tirion-sessions.py`.
- 21 of the 24 sessions match a task file kept here. Three continued earlier tasks and their texts were not kept: a follow-up of `d2-crew`, the follow-up that wrote `test/crew.test.ts`, and a follow-up of `d5b-publish-tests`. The first `d2-crew` session was cancelled and then run again.
- The eight tasks from 20 and 21 December (`phase6-*`, `phase7-*` and `phase9-*`) also have start and end times in `docs/tirion-tasks/tirion-runs.jsonl` and Tirion's own result files (`*.result.json`). The earlier ones have only the session records, and their dates also agree with the Claude Code session record.
- The session records are files on the author's laptop. They are written by Tirion, but they are not signed, and nobody else can check them without seeing the folder.
- Claude Code wrote the task files and checked the results. It also edited files under `src/` by hand 34 times (2 with the editor tool and 32 with small scripted replacements). This count comes from the session record, so it is approximate.
- Tirion's tool calls contain 4,345 lines for `src/` and 6,208 lines for `test/`. The repository now has 4,617 and 6,452. These numbers are not shares, because files were written more than once. We do not know how many lines of the final code Tirion wrote and how many Claude Code edited.
- In the overnight runs Tirion is the Writer, and every call is recorded in the run log. The class-validator run made 586 Writer calls: 555 wrote a test and 31 said the bug cannot be caught.
