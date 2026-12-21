# Tirion sessions

Tirion keeps its own record of every session in its home folder. This page is a table made from those records for the `temper` workspace. Nothing in it was typed by hand.

The table was made with `docs/extract-tirion-sessions.py`. The script only reads Tirion's files and prints no prompts or answers:

```
python3 docs/extract-tirion-sessions.py ~/.tirion/workspaces/<workspace>/state/sessions docs/tirion-tasks
```

| Session | Start (UTC) | Model | Mode | Result | Run time | Tokens in / out | Write calls | Lines sent to src / test | Task file |
|---|---|---|---|---|---|---|---|---|---|
| `sess_db9748b9691a6a84` | 2026-12-18 07:55 | sonnet-5-5 | build | completed | 102 s | 219,202 / 18,218 | 9 | 405 / 548 | `a-core.txt` |
| `sess_57e04c9583d872bf` | 2026-12-18 07:58 | sonnet-5-5 | build | completed | 290 s | 401,257 / 44,880 | 7 | 546 / 745 | `b-referee.txt` |
| `sess_c0ced923777134c2` | 2026-12-18 08:06 | haiku-5-5 | build | completed | 206 s | 355,314 / 48,771 | 4 | 320 / 468 | `c1-scout.txt` |
| `sess_ac36909ac0d54c65` | 2026-12-18 08:10 | haiku-5-5 | build | completed | 156 s | 560,833 / 35,360 | 3 | 234 / 433 | `c2-cli.txt` |
| `sess_a4f6cd2b1902e56e` | 2026-12-18 08:39 | haiku-5-5 | build | completed | 437 s | 1,292,767 / 102,709 | 13 | 146 / 491 | `d1-writer.txt` |
| `sess_7bb948c7e9443ed4` | 2026-12-18 08:57 | haiku-5-5 | build | cancelled | 360 s | 1,290,335 / 91,262 | 4 | 443 / 96 | `d2-crew.txt` |
| `sess_acf28ff93e5d3127` | 2026-12-18 09:03 | haiku-5-5 | build | completed | 148 s | 567,536 / 38,096 | 2 | 219 / 17 | `(task text not kept)` |
| `sess_a7a035f9bafd9407` | 2026-12-18 09:07 | haiku-5-5 | build | completed | 256 s | 636,004 / 57,160 | 2 | 0 / 583 | `(task text not kept)` |
| `sess_31cb8d10a95a635c` | 2026-12-18 09:28 | haiku-5-5 | build | completed | 245 s | 1,059,510 / 55,365 | 5 | 55 / 50 | `d3-cli-run.txt` |
| `sess_dfdee6c95b5cb823` | 2026-12-18 09:33 | haiku-5-5 | build | completed | 205 s | 576,081 / 47,875 | 2 | 323 / 310 | `d3a-cli.txt` |
| `sess_3041d256a240d61d` | 2026-12-18 12:20 | haiku-5-5 | build | completed | 246 s | 529,577 / 65,970 | 4 | 494 / 460 | `d4-report.txt` |
| `sess_1fcc9d21a60a8fd3` | 2026-12-18 12:26 | haiku-5-5 | build | completed | 296 s | 965,734 / 71,972 | 6 | 694 / 69 | `d5a-publish.txt` |
| `sess_dad3352045e3f765` | 2026-12-18 12:41 | haiku-5-5 | build | completed | 244 s | 670,141 / 56,109 | 2 | 0 / 389 | `d5b-publish-tests.txt` |
| `sess_fc4961f9c708c38e` | 2026-12-18 12:45 | haiku-5-5 | build | completed | 169 s | 353,902 / 40,859 | 2 | 0 / 362 | `(task text not kept)` |
| `sess_862587dc10b74b63` | 2026-12-18 12:51 | haiku-5-5 | build | completed | 208 s | 786,794 / 46,379 | 3 | 164 / 275 | `d5d-publish-cli.txt` |
| `sess_edfebf9a95dbf300` | 2026-12-19 02:50 | haiku-5-5 | build | completed | 66 s | 243,262 / 14,595 | 3 | 0 / 231 | `p4a-checks-tests.txt` |
| `sess_454562ef47cefc25` | 2026-12-20 10:03 | haiku-5-5 | build | completed | 33 s | 213,818 / 4,130 | 3 | 17 / 62 | `phase6-task1-config.md` |
| `sess_5cbf72136eafafdc` | 2026-12-20 10:04 | sonnet-5-5 | build | completed | 44 s | 187,109 / 5,031 | 2 | 31 / 107 | `phase6-task2-referee.md` |
| `sess_7dc0b965f05494b3` | 2026-12-20 10:09 | haiku-5-5 | build | completed | 82 s | 286,465 / 8,472 | 3 | 0 / 47 | `phase6-task3-gaps.md` |
| `sess_a9800a6a74f82d45` | 2026-12-21 04:26 | sonnet-5-5 | build | completed | 106 s | 396,091 / 9,623 | 2 | 88 / 185 | `phase7-task1-report.md` |
| `sess_2f911c3a920b3cc9` | 2026-12-21 04:30 | haiku-5-5 | build | completed | 52 s | 212,541 / 7,648 | 3 | 3 / 33 | `phase7-task2-publish-log.md` |
| `sess_4fce49ab14c02c9d` | 2026-12-21 05:00 | haiku-5-5 | build | completed | 35 s | 75,286 / 1,204 | 1 | 4 / 17 | `phase7-task3-merge-default.md` |
| `sess_adfef02f8b754ccd` | 2026-12-21 07:35 | sonnet-5-5 | build | completed | 56 s | 303,132 / 7,620 | 3 | 79 / 102 | `phase9-task1-compile-error.md` |
| `sess_6d196c82c9cf00d4` | 2026-12-21 07:39 | sonnet-5-5 | build | completed | 64 s | 468,321 / 7,831 | 4 | 80 / 128 | `phase9-task2-retry-blocked.md` |

Sessions: 24. By model: haiku-5-5 18, sonnet-5-5 6.
Lines sent in write calls: 4,345 to src, 6,208 to test.

## How to read it

- All 24 sessions ran in Tirion's `build` mode, on the Claude Pro plan, through the headless runner.
- "Write calls" is the number of `write_file` and `apply_patch` calls Tirion made. "Lines sent" counts the lines inside those calls. It includes unchanged lines inside a replaced block, and a file that was written more than once is counted each time. So it is a measure of what Tirion wrote, not a share of the final code. The repository now has 4,617 lines in `src/` and 6,452 lines in `test/`.
- 21 sessions match a kept task file. Three do not, because their task texts were not kept: the follow-up of `d2-crew` (09:03), the follow-up that wrote `test/crew.test.ts` (09:07), and a follow-up of `d5b-publish-tests` (12:45). The first `d2-crew` session was cancelled and then run again.
- Claude Code also edited `src/` by hand about 34 times (see `docs/tirion-build-record.md`). Those edits are not in this table.

## Limits

- The records are files on the author's laptop. We made this table from them, but nobody else can check it without seeing the folder, and the files are not signed. They are written by Tirion and not by us. We will show the folder on request.
- The table does not say which lines of the final code came from Tirion and which were changed later by Claude Code.
