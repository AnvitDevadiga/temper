<p align="center">
  <img src="docs/assets/banner.svg" width="100%" alt="Temper. Finds the bugs your tests miss, then writes the tests that catch them. Built for the WeMakeDevs Night Shift hackathon. Class-validator went from 78.8% to 96.3% in one overnight run.">
</p>

<p align="center">
  <a href="https://github.com/AnvitDevadiga/temper/actions/workflows/ci.yml"><img src="https://github.com/AnvitDevadiga/temper/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://sonarcloud.io/project/overview?id=AnvitDevadiga_temper"><img src="https://sonarcloud.io/api/project_badges/measure?project=AnvitDevadiga_temper&metric=alert_status" alt="SonarQube quality gate"></a>
  <a href="https://sonarcloud.io/project/overview?id=AnvitDevadiga_temper"><img src="https://sonarcloud.io/api/project_badges/measure?project=AnvitDevadiga_temper&metric=coverage" alt="Coverage"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/AnvitDevadiga/temper?color=ff5adc&labelColor=100c1d&style=flat-square" alt="License"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-22.18%2B-4df2ff?labelColor=100c1d&style=flat-square" alt="Node.js 22.18 or newer"></a>
  <a href="docs/tirion-sessions.md"><img src="https://img.shields.io/badge/built%20with-Tirion-ff5adc?labelColor=100c1d&style=flat-square" alt="Built with Tirion"></a>
  <a href="#04--the-two-runs"><img src="https://img.shields.io/badge/runs%20on-Omega-ffeb4e?labelColor=100c1d&style=flat-square" alt="Runs on Omega"></a>
</p>

<p align="center"><a href="https://youtu.be/fA_4yatRJfY">Demo video</a> &nbsp;·&nbsp; <a href="#01--results">Results</a> &nbsp;·&nbsp; <a href="#03--how-a-night-shift-works">How it works</a> &nbsp;·&nbsp; <a href="#05--where-to-check-the-claims">Check the claims</a> &nbsp;·&nbsp; <a href="#06--get-started">Get started</a> &nbsp;·&nbsp; <a href="#09--limits">Limits</a></p>

<p align="center">
  <a href="https://youtu.be/fA_4yatRJfY"><img src="docs/assets/watch.svg" width="100%" alt="Watch the demo video on YouTube. It is less than 3 minutes and shows Tirion's session records, the 8-hour overnight log, and the live kill -9 test."></a>
</p>

**Temper finds the bugs your tests miss, then writes tests that catch them.** It is built to run overnight, and it proves every test by running it.

Built for the WeMakeDevs Night Shift hackathon, with Tirion, Omega from Future AGI, and SonarQube Cloud from Sonar.

## 01 / Results

<p align="center">
  <img src="docs/assets/results.svg" width="100%" alt="Results of the class-validator run. Mutation score 96.3 percent, up from 78.8, with 2,394 of 2,486 planted bugs caught. The crew ran 8 hours 0 minutes 29 seconds untouched, with no restart in the crew log. 527 surviving bugs found, 365 proven, 118 given up on, 44 not reached. 586 Writer calls and 512 ledger receipts. All 365 proven tests merged after SonarQube passed, and an independent re-run confirmed all 365.">
</p>

<p align="center">
  <img src="docs/assets/night-city.svg" width="100%" alt="Night city. One block for each of the 527 surviving bugs, in the order the crew tried them. A taller block means Tirion took longer to write the test. 365 blocks are proven tests, 65 are bugs where no tests ran (60 of them do not compile when planted, and 5 are unexplained), 31 are bugs Tirion called equivalent, 22 are bugs where the test passed on the real code and on the bugged code, and 44 were not reached. A chart below shows proven tests per hour in UTC, from 11:00 to 19:00: 29, 54, 53, 47, 32, 44, 29, 44 and 33.">
</p>

<p align="center">
  <img src="docs/assets/achievements.svg" width="100%" alt="Four achievements. Night shift: the crew ran 8 hours with nobody touching it. Pull the plug: kill -9 the crew, start it again, and nothing is repeated. Quality gate: 365 pull requests merged, each after SonarQube passed. Show your work: every hand step and every unverified claim is listed.">
</p>

The overnight run on a fork of `class-validator`, 20 December 2026. The night city and the hourly chart above are read from `runs/run-20261220-112838.log` by `docs/art/make_readme_art.py`. Below are the top of the morning report and the first and last lines of the overnight log, copied from the files in `runs/`. Lines are left out only where `...` appears. Nothing else is edited.

```text
# Temper morning report

## Result

- Mutation score before: 78.8% (1959 of 2486 caught).
- Mutation score after: 96.3% (2394 of 2486 caught), measured by a fresh Stryker run.
- Proven: 365.
- Gave up: 118.
- Errored: 0.
- Not reached: 44.
- Stop reason: the time limit was reached.
- Pull requests: 365 opened, 365 merged after the checks passed, 0 blocked, 0 errored.

...

## Checked by an independent re-run

- Confirmed by the re-run: 365 of 365 merged proven mutants.
```

```text
2026-12-20T11:28:38.978Z crew     no source file was left mutated
2026-12-20T11:28:39.003Z scout    527 surviving mutants in ranked order
2026-12-20T11:28:39.009Z crew     new run run-20261220-112838
2026-12-20T11:28:39.013Z crew     attempt 1 started on mutant 18: src/container.ts line 51, ConditionalExpression
2026-12-20T11:28:48.843Z writer   [18-a1-r0] written test/mutants/container-ts-m18.test.ts in 9.8s, tokens in 53635 out 1171
2026-12-20T11:28:51.552Z referee  [18-a1-r0] proven for test/mutants/container-ts-m18.test.ts on mutant 18: passes on the real code and fails on the mutant
2026-12-20T11:29:21.560Z crew     proven mutant 18 after 1 attempt(s): passes on the real code and fails on the mutant
...
2026-12-20T19:29:08.431Z crew     proven mutant 1806 after 1 attempt(s): passes on the real code and fails on the mutant
2026-12-20T19:29:08.436Z crew     stopped: deadline
```

Start with `runs/run-20261220-112838-notes.md`. It lists every step done by hand and everything that was not verified. The pull-the-plug test is recorded in `runs/pull-the-plug-20261221.txt`.

## 02 / The problem

Code coverage shows which lines your tests run. It does not show whether your tests would notice a bug on those lines.

Mutation testing checks that. It plants small bugs in your code one at a time, for example changing `>` to `>=`. A good test suite fails when it sees one. If the tests still pass, that bug survived, and that part of your code is not really protected.

Example: the `cron-parser` library has 100% test coverage. We planted 1,394 bugs in it. The tests missed 154 of them, a mutation score of 88.95%.

<p align="center">
  <img src="docs/assets/divider.svg" width="100%" alt="">
</p>

## 03 / How a night shift works

1. **Pick a chore.** Write a test for every bug that survives mutation testing. In the class-validator run the Scout listed 527 of them.
2. **Build the crew with Tirion.** Tirion is the Writer in every overnight run. It also wrote or changed code in this repository through 21 task files (see Tools used).
3. **Clock out.** The crew ran for 8 hours 0 minutes 29 seconds untouched, and every step is timestamped in `runs/`.
4. **Pull the plug.** The crew was killed with `kill -9` while Tirion was working. It started again, took over the step that was in flight, and repeated no finished work.

<p align="center">
  <img src="docs/assets/crew.svg" width="100%" alt="The crew. Scout plants bugs with Stryker and lists the survivors. Writer, which is Tirion, writes one test per bug. Referee proves the test on the real code and on the bugged code. Publish opens one pull request per proven test, merged after the SonarQube check passes. Reporter writes the morning report. Omega keeps a durable journal under every step.">
</p>

Temper is a small crew with four roles.

- **Scout** runs mutation testing and lists the surviving bugs, easiest first.
- **Writer** is Tirion. It writes one test aimed at one surviving bug.
- **Referee** runs that test on the real code and on the bugged code. The test counts as proven only if it passes on the real code, fails on the bugged code, and passes again on the real code afterward. It plants the bug the way Stryker reads it, and it can first format the new test with your repository's formatter and run your repository's own checks, such as a type check, on it. The Referee never trusts the Writer.
- **Reporter** writes a morning report: the score before and after, which tests were proven, and what failed.

Every verdict is written to a log where each entry contains the hash of the one before it, so edits and deletions in the middle of the log are detected.

## 04 / The two runs

Working now: the Scout, the Writer, the Referee, the overnight crew with crash recovery, pull requests that merge only after their checks pass, and the morning report. All of it runs from the command line.

### First run: cron-parser, 18 December

A full overnight run on a fork of `cron-parser`. The crew tried 149 bugs in 5 hours 17 minutes, proved 87, and merged 82 pull requests after their checks passed. A fresh Stryker run measured the score going from 89.31% to 95.55%. The log and the morning report are in `runs/`. During that run the crew was stopped with `kill -9` and resumed without repeating finished work.

Timing of that run: it took 6 hours 21 minutes from the first start to the final report (14:52 to 21:13 UTC on 18 December 2026). The crew was killed once on purpose at about 15:13 UTC for the pull-the-plug test and restarted at 15:14. After the restart it ran untouched for 5 hours 59 minutes. Every step is timestamped in `runs/`.

The run showed two gaps in the Referee, both fixed afterward. It planted some operator bugs differently from Stryker, so one proven test did not catch the real bug. And it did not run the repository's own checks, so 5 tests broke the type check and their pull requests were blocked.

### Second run: class-validator, 20 and 21 December

A second run was done on a fork of `class-validator` on 20 and 21 December 2026. The crew ran untouched for 8 hours 0 minutes 29 seconds (11:28 to 19:29 UTC on 20 December). The longest gap between two log lines was 136 seconds, and the crew log has no restart. It proved 365 tests, gave up on 118 bugs and did not reach 44. A fresh Stryker run on a clean clone of the fork measured the score going from 78.8% to 96.3% (1,959 to 2,394 of 2,486 bugs caught). All 365 tests are merged, each after its checks passed, and an independent re-run confirmed all 365. Two of them, #210 and #307, were blocked at first by a GitHub error and a scanner error, and were merged on 21 December by `temper publish --retry-blocked` (see Limits). The log, the morning report and hand-written notes are in `runs/`.

### What was done by hand

The run was done on a MacBook Air M4 (16 GB, no fan). About 10 hours after launch, an editor crash killed the wrapper script during the final scoring step. The crew had already stopped on its 8-hour deadline and the first 300 pull requests had been handled. The scoring step was started again by hand with 3 workers instead of 8, to keep the fanless laptop cool. The console log records both the crash and the restart.

The first publish stopped at the 300 pull request limit that we had set, which left 65 proven tests unpublished. We ran `temper publish` again by hand with a higher limit. The crew log and the console log record that second publish. The score was measured three times after the run: 95.21% with 299 merged tests, 96.3% with 363, and 96.3% with all 365 after the retry. The last two tests did not change the score, because other tests had already caught those two bugs. `runs/run-20261220-112838-notes.md` lists everything done by hand and everything not verified.

<p align="center">
  <img src="docs/assets/divider.svg" width="100%" alt="">
</p>

## 05 / Where to check the claims

| Claim | Where to look |
|---|---|
| The crew ran untouched for more than 6 hours | `runs/run-20261220-112838.log`, crew lines from 11:28 to 19:29 UTC, and `runs/overnight-cv-console.log` |
| The crew survives being killed | The restart at 15:14 UTC in `runs/run-20261218-145941.log` ("took over the lock left by dead pid"), and a recorded repeat in `runs/pull-the-plug-20261221.txt` with its log |
| A short demo of Tirion, the overnight log and the kill test | [The demo video on YouTube](https://youtu.be/fA_4yatRJfY), less than 3 minutes. The kill -9 clip is sped up about 4x, and the video says so on screen |
| What the run produced | `runs/run-20261220-112838-report.md`. The first version of the report is kept next to it, because the notes explain why it was replaced |
| What was done by hand | `runs/run-20261220-112838-notes.md` |
| How Tirion was used | `docs/tirion-build-record.md`, `docs/tirion-sessions.md` (from Tirion's own session records) and the task files in `docs/tirion-tasks/` |
| The pull requests and their checks | [the pull requests on the fork](https://github.com/AnvitDevadiga/class-validator/pulls?q=is%3Apr) |
| The quality gate of this repository | [SonarQube Cloud project](https://sonarcloud.io/project/overview?id=AnvitDevadiga_temper) |

## 06 / Get started

### Requirements

- Node.js 22.18 or newer
- A target repository that uses Jest, with a clean git tree
- Tirion installed and signed in, for the Writer
- A Mac that stays awake and plugged in for an overnight run

### Install

```
git clone https://github.com/AnvitDevadiga/temper.git
cd temper
npm install
npm run build
```

Run the commands below with `node dist/cli.js <command>`. To type `temper <command>` instead, run `npm link` once.

### Configure

<details>
<summary>Show the config file and what each part does</summary>

Create `temper.config.json`. Relative paths are resolved from this file.

```json
{
  "target": {
    "repoDir": "../cron-parser",
    "runner": "jest",
    "env": { "TZ": "UTC" },
    "mutate": ["src/**/*.ts", "!src/index.ts"],
    "allowedTestDir": "tests/mutants",
    "tsconfig": "tsconfig.json",
    "testTimeoutMs": 60000,
    "checks": [
      {
        "name": "tsc",
        "command": "npx",
        "args": ["--no-install", "tsc", "--noEmit", "--ignoreConfig", "--strict", "--target", "ESNext", "--module", "nodenext", "--moduleResolution", "nodenext", "--esModuleInterop", "--skipLibCheck", "--types", "node,jest", "{testFile}"],
        "timeoutMs": 120000
      }
    ],
    "format": {
      "name": "prettier",
      "command": "npx",
      "args": ["--no-install", "prettier", "--write", "{testFile}"],
      "timeoutMs": 60000
    }
  },
  "stateDir": ".temper-state",
  "runsDir": "runs",
  "crew": {
    "maxMutants": 200,
    "maxAttempts": 2,
    "maxHours": null,
    "pauseMs": 30000,
    "writer": {
      "command": "tirion",
      "provider": "claude_code",
      "model": "claude-haiku-5-5",
      "timeoutSec": 600,
      "passEnv": []
    }
  },
  "publish": {
    "repo": "AnvitDevadiga/cron-parser",
    "baseBranch": "master",
    "requiredCheck": "SonarQube",
    "checkTimeoutMin": 45,
    "pollSeconds": 30,
    "merge": false,
    "maxPulls": 100,
    "branchPrefix": "temper"
  }
}
```

`allowedTestDir` is the only place a new test may live. Temper rejects any run that changes files outside it.

`checks` is optional. Each check is a command that runs on the new test before the Referee judges it, and `{testFile}` is replaced with the path of that test. A test that fails a check is rejected, and the error is sent back to Tirion for its next try. Use it for rules your own CI applies to tests, such as a type check. Without it, a test can pass the Referee and still fail your CI.

`format` is optional. It is one command that rewrites the new test into your repository's style, for example `prettier --write {testFile}`. It runs before the checks, and the Referee judges and records the formatted file, so the recorded hash matches the file that gets published. Use it when your CI rejects badly formatted tests. If the formatter fails, the test is rejected and the error is sent back to Tirion.

The `crew` block is optional. The values above are the defaults, except `pauseMs`: its default is `0`, and `30000` is what the class-validator run used. `passEnv` lists the names of environment variables to hand to Tirion, for example an API key for another provider. Never put the key itself in this file.

The `publish` block is needed only for `temper publish`. `repo` is the GitHub repository that receives the pull requests, and `requiredCheck` is the name of the check that must pass before a merge. Branches are named `<branchPrefix>/m<id>`. Use a new prefix for each pass, so an earlier pull request is never mistaken for a new one. `merge` is `false` unless you set it to `true`, which leaves every pull request open for a person to merge. `maxPulls` caps how many pull requests one publish opens, and `temper publish --max-prs <n>` raises the cap for one run.

`pauseMs` waits that long after each Writer call that finished. The class-validator run used `30000`, `maxMutants` 600, `maxPulls` 300 and the branch prefix `temper-cv`. `temper.cv.config.json` is that run's exact configuration. The final scoring used the same file with two changes: `repoDir` pointed at a fresh clone of the fork, and `target.concurrency` was set to 3 so a fanless laptop stays cool. `target.concurrency` is the number of Stryker workers and is optional.

</details>

### Use

```
temper preflight        check the target repository
temper install-tooling  install Stryker into the target without saving it
temper scout            measure the mutation score and list surviving bugs
temper judge --mutant <id> --test <file>
                        run the Referee on one test and one bug
temper run              run the crew: write, judge and record a test per bug
temper status           show the run, the crew, the log tail and the ledger
temper publish          open a pull request per proven test and merge it after the checks pass
temper rescore          measure the mutation score again, into a separate folder
temper report           write the morning report as markdown
temper recover          restore a source file left changed by a crash
temper verify           check the verdict log is intact
```

`temper run` accepts `--hours <n>`, `--max-mutants <n>` and `--new`. Without `--new` it resumes the last run. `temper publish` accepts `--max-prs <n>`. `temper report` accepts `--out <file>`.

## 07 / Run it

### Pull requests

`temper publish` turns each proven test into a pull request on the repository named in the `publish` block.

1. It opens one pull request per proven test, from a branch named `temper/m<id>`. Each branch contains only that test file.
2. It waits for the checks. The pull request is merged only when the `requiredCheck` passes and no other check on it has failed or is still running.
3. A pull request whose checks fail or time out is left open and appears in the report as blocked.

Temper never force-pushes. It refuses to start if `origin` is not the configured repository. Every step is saved, so a run that is killed and started again does not open the same pull request twice. For this to protect you, turn on branch protection in the target repository and require the same check there. Then GitHub enforces the rule even if Temper has a bug.

### Run overnight

```
scripts/overnight.sh temper.config.json 8
```

This keeps the Mac awake with `caffeinate`, runs the crew for 8 hours, and starts it again after 30 minutes if Tirion hits a usage limit. When the crew stops, the script runs `temper publish`, then `temper rescore`, then `temper report`, and each step runs even if the one before it failed. Keep the lid open and the charger plugged in, because a closed lid still sleeps the Mac. Start it from Terminal.app, not from inside an editor: twice the script died together with the editor that started it. The run log is written to `runs/`, one timestamped line per event, and the morning report is saved next to it.

A second pass can retry what the first one gave up on. `temper.pass2.config.json` uses a stronger model, a new state folder, three attempts per bug and its own branch prefix. The Scout measures the survivors again, so the second pass starts from the current score.

```
scripts/overnight.sh temper.pass2.config.json 8
```

If the crew is killed or the power fails, run it again. Finished work is read back from the journal and not repeated. A step that was in flight is run once more.

### Check crash recovery

```
node scripts/pull-the-plug.mjs --config temper.config.json
```

This starts a real run, kills it with `kill -9` while Tirion is working, starts it again, and checks that the second run resumed, repeated no finished work, left the ledger valid, and changed nothing outside `allowedTestDir`.

The recorded tests, on 18 and 21 December, ran before `src/crew.ts` got 4 new lines on 21 December (commit `6de972a`) that stop retrying bugs that do not compile. Those lines do not touch the recovery code, but the recorded tests did not run them. Run the script to check the current code.

<p align="center">
  <img src="docs/assets/divider.svg" width="100%" alt="">
</p>

## 08 / Tools used

- **Tirion** wrote or changed code in this repository through 21 task files, including the first version of the main modules, and it is the Writer in every overnight run. Its own records list 24 build sessions that sent 4,345 lines to `src/` and 6,208 lines to `test/` ([the table](docs/tirion-sessions.md)). Claude Code wrote the task files, checked the results and also edited `src/` by hand. [The build record](docs/tirion-build-record.md) says what is not recorded.
- **Omega** runs the crew and saves its progress.
- **SonarQube Cloud** checks the quality of every change.
- **Stryker** plants the bugs.
- **Claude Code** directed the build, tested and fixed the code, and wrote the configuration and this README.

## 09 / Limits

- A proven test means it catches that one planted bug. It does not mean the code is bug-free.
- Some planted bugs change nothing a test can observe. No test can catch those.
- Tirion may answer that a planted bug cannot be caught by any test. Temper records that as the model's claim and does not verify it. In the class-validator run this happened 31 times. In the earlier `cron-parser` run Tirion said it for 37 bugs, and a later pass proved a test for 7 of them, so the claim is sometimes wrong.
- Some planted bugs make the target fail to compile. Jest then reports that no tests ran, and the Referee marks the bug inconclusive. In the class-validator run this stopped 65 bugs. We replayed each one: 60 fail the TypeScript check when planted, and 5 in `src/utils/get-global.util.ts` load fine in a bare import and we have not found why they fail. The script is `docs/no-tests-ran-check.mjs` and its output is `docs/no-tests-ran-check.txt`. The run itself retried these bugs, which wasted time. Since then the Referee gives them their own reason (the planted bug does not compile), the crew stops after the first try, and the report lists them as cannot be planted. That change was tested on real planted bugs and on a test suite, but no overnight run has used it yet. The 5 unexplained bugs are still treated as no tests ran.
- The pause after a Writer call is a setting. In the class-validator run the pauses took 4 hours 38 minutes of the 8 hours, and Tirion itself took about 3 hours. A shorter pause would try more bugs.
- The class-validator run sent 58,288,365 input tokens and 1,421,261 output tokens to Tirion in 586 Writer calls, as Tirion reported them. You can add up the `tokens in` and `out` figures in `runs/run-20261220-112838.log` to check. A Claude Pro subscription paid for them, so there is no dollar figure. Temper has no spending cap. A run is limited only by `maxMutants`, `maxHours`, `maxAttempts` and `pauseMs`.
- Pull requests were merged without a human review. The fork required only the SonarQube check, and `publish.merge` was `true` for the class-validator run. SonarQube has not rejected a test for its own findings: in the `cron-parser` run the 5 blocked pull requests passed SonarQube and failed the build, and in the class-validator run the 2 blocked ones failed on a GitHub error and a scanner error. Review the pull requests before you merge, or leave `merge` off.
- A pull request can be blocked by the infrastructure and not by its test. Two were blocked in the class-validator run, one by a GitHub server error and one by a SonarQube scanner error. Both passed when their checks were run again. Temper did not retry a blocked pull request until we added `temper publish --retry-blocked`, which checks them again and merges the ones that now pass. It merged both pull requests on 21 December, after the run.
- Unattended runs refuse shell commands whose effect cannot be bounded. When Tirion tries one, Temper retries up to three times, then records a failure.
- One crew can run per state folder. A second one refuses to start.
- A test could try to cheat by reading the source text. The Referee rejects tests that read the file they test, but this check is a guard, not a proof. Review the tests you merge.
- Deleting only the newest entries from the verdict log is not detected by `verify`. Compare the printed head hash with a copy you kept.
- The Referee plants a bug by editing source text. It puts operator changes in parentheses so the planted bug matches the one Stryker tested. A bug that would start a line right after an unfinished statement is refused instead of planted, and the test is marked inconclusive.
- Only Jest targets are supported.

## License

MIT

<p align="center">
  <img src="docs/assets/debug.svg" width="100%" alt="Summary of this repository on 22 December 2026. Temper 0.1.0. Run run-20261220-112838. The crew ran 8 hours 0 minutes 29 seconds and stopped on its deadline. The ledger has 512 receipts and verifies. 365 pull requests merged, 0 open, 0 blocked. 613 tests pass with 95.7 percent coverage. The SonarQube gate is OK. The Writer is Tirion on claude-haiku-5-5 and made 586 calls. The run was done on a MacBook Air M4 with 16 GB and no fan.">
</p>

The pictures in this README are drawn by `docs/art/make_readme_art.py`. The night city and the hourly chart are read from `runs/run-20261220-112838.log`, and the step counts from `runs/run-20261220-112838-report.md`. The other numbers in the pictures are typed in from the morning report, the notes and the SonarQube page, and the last panel is a snapshot of 22 December 2026. The art is original, made of plain squares, and is not affiliated with any game or game company.

<p align="center">
  <sub>Temper &nbsp;·&nbsp; MIT &nbsp;·&nbsp; Built for the WeMakeDevs Night Shift hackathon</sub>
</p>
