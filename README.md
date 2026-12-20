# Temper

Temper finds the bugs your tests miss, then writes tests that catch them. It is built to run overnight, and it proves every test by running it.

## The problem

Code coverage shows which lines your tests run. It does not show whether your tests would notice a bug on those lines.

Mutation testing checks that. It plants small bugs in your code one at a time, for example changing `>` to `>=`. A good test suite fails when it sees one. If the tests still pass, that bug survived, and that part of your code is not really protected.

Example: the `cron-parser` library has 100% test coverage. We planted 1,394 bugs in it. The tests missed 154 of them, a mutation score of 88.95%.

## How it works

Temper is a small crew with four roles.

- **Scout** runs mutation testing and lists the surviving bugs, easiest first.
- **Writer** is Tirion. It writes one test aimed at one surviving bug.
- **Referee** runs that test on the real code and on the bugged code. The test counts as proven only if it passes on the real code, fails on the bugged code, and passes again on the real code afterward. It plants the bug the way Stryker reads it, and it can first format the new test with your repository's formatter and run your repository's own checks, such as a type check, on it. The Referee never trusts the Writer.
- **Reporter** writes a morning report: the score before and after, which tests were proven, and what failed.

Every verdict is written to a log where each entry contains the hash of the one before it, so edits and deletions in the middle of the log are detected.

## Status

Working now: the Scout, the Writer, the Referee, the overnight crew with crash recovery, pull requests that merge only after their checks pass, and the morning report. All of it runs from the command line.

Tested so far: a full overnight run on a fork of `cron-parser`. The crew tried 149 bugs in 5 hours 17 minutes, proved 87, and merged 82 pull requests after their checks passed. A fresh Stryker run measured the score going from 89.31% to 95.55%. The log and the morning report are in `runs/`. During that run the crew was stopped with `kill -9` and resumed without repeating finished work.

Timing of that run: it took 6 hours 21 minutes from the first start to the final report (14:52 to 21:13 UTC on 18 December 2026). The crew was killed once on purpose at about 15:13 UTC for the pull-the-plug test and restarted at 15:14. After the restart it ran untouched for 5 hours 59 minutes. Every step is timestamped in `runs/`.

The run showed two gaps in the Referee, both fixed afterward. It planted some operator bugs differently from Stryker, so one proven test did not catch the real bug. And it did not run the repository's own checks, so 5 tests broke the type check and their pull requests were blocked.

## Requirements

- Node.js 22.18 or newer
- A target repository that uses Jest, with a clean git tree
- Tirion installed and signed in, for the Writer
- A Mac that stays awake and plugged in for an overnight run

## Install

```
git clone https://github.com/AnvitDevadiga/temper.git
cd temper
npm install
npm run build
```

Run the commands below with `node dist/cli.js <command>`. To type `temper <command>` instead, run `npm link` once.

## Configure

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
    "pauseMs": 0,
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
    "merge": true,
    "maxPulls": 100,
    "branchPrefix": "temper"
  }
}
```

`allowedTestDir` is the only place a new test may live. Temper rejects any run that changes files outside it.

`checks` is optional. Each check is a command that runs on the new test before the Referee judges it, and `{testFile}` is replaced with the path of that test. A test that fails a check is rejected, and the error is sent back to Tirion for its next try. Use it for rules your own CI applies to tests, such as a type check. Without it, a test can pass the Referee and still fail your CI.

`format` is optional. It is one command that rewrites the new test into your repository's style, for example `prettier --write {testFile}`. It runs before the checks, and the Referee judges and records the formatted file, so the recorded hash matches the file that gets published. Use it when your CI rejects badly formatted tests. If the formatter fails, the test is rejected and the error is sent back to Tirion.

The `crew` block is optional and the values above are the defaults. `passEnv` lists the names of environment variables to hand to Tirion, for example an API key for another provider. Never put the key itself in this file.

The `publish` block is needed only for `temper publish`. `repo` is the GitHub repository that receives the pull requests, and `requiredCheck` is the name of the check that must pass before a merge. Branches are named `<branchPrefix>/m<id>`. Use a new prefix for each pass, so an earlier pull request is never mistaken for a new one.

## Use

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

## Pull requests

`temper publish` turns each proven test into a pull request on the repository named in the `publish` block.

1. It opens one pull request per proven test, from a branch named `temper/m<id>`. Each branch contains only that test file.
2. It waits for the checks. The pull request is merged only when the `requiredCheck` passes and no other check on it has failed or is still running.
3. A pull request whose checks fail or time out is left open and appears in the report as blocked.

Temper never force-pushes. It refuses to start if `origin` is not the configured repository. Every step is saved, so a run that is killed and started again does not open the same pull request twice. For this to protect you, turn on branch protection in the target repository and require the same check there. Then GitHub enforces the rule even if Temper has a bug.

## Run overnight

```
scripts/overnight.sh temper.config.json 8
```

This keeps the Mac awake with `caffeinate`, runs the crew for 8 hours, and starts it again after 30 minutes if Tirion hits a usage limit. When the crew stops, the script runs `temper publish`, then `temper rescore`, then `temper report`, and each step runs even if the one before it failed. Keep the lid open and the charger plugged in, because a closed lid still sleeps the Mac. The run log is written to `runs/`, one timestamped line per event, and the morning report is saved next to it.

A second pass can retry what the first one gave up on. `temper.pass2.config.json` uses a stronger model, a new state folder, three attempts per bug and its own branch prefix. The Scout measures the survivors again, so the second pass starts from the current score.

```
scripts/overnight.sh temper.pass2.config.json 8
```

If the crew is killed or the power fails, run it again. Finished work is read back from the journal and not repeated. A step that was in flight is run once more.

## Check crash recovery

```
node scripts/pull-the-plug.mjs --config temper.config.json
```

This starts a real run, kills it with `kill -9` while Tirion is working, starts it again, and checks that the second run resumed, repeated no finished work, left the ledger valid, and changed nothing outside `allowedTestDir`.

## Tools used

- **Tirion** wrote most of the code in this repository and acts as the Writer.
- **Omega** runs the crew and saves its progress.
- **SonarQube Cloud** checks the quality of every change.
- **Stryker** plants the bugs.
- **Claude Code** directed the build, tested and fixed the code, and wrote the configuration and this README.

## Limits

- A proven test means it catches that one planted bug. It does not mean the code is bug-free.
- Some planted bugs change nothing a test can observe. No test can catch those.
- Tirion may answer that a planted bug cannot be caught by any test. Temper records that as the model's claim and does not verify it.
- Unattended runs refuse shell commands whose effect cannot be bounded. When Tirion tries one, Temper retries up to three times, then records a failure.
- One crew can run per state folder. A second one refuses to start.
- A test could try to cheat by reading the source text. The Referee rejects tests that read the file they test, but this check is a guard, not a proof. Review the tests you merge.
- Deleting only the newest entries from the verdict log is not detected by `verify`. Compare the printed head hash with a copy you kept.
- The Referee plants a bug by editing source text. It puts operator changes in parentheses so the planted bug matches the one Stryker tested. A bug that would start a line right after an unfinished statement is refused instead of planted, and the test is marked inconclusive.
- Only Jest targets are supported.

## License

MIT
