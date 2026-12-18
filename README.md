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
- **Referee** runs that test on the real code and on the bugged code. The test counts as proven only if it passes on the real code, fails on the bugged code, and passes again on the real code afterward. The Referee never trusts the Writer.
- **Reporter** writes a morning report: the score before and after, which tests were proven, and what failed.

Every verdict is written to a log where each entry contains the hash of the one before it, so edits and deletions in the middle of the log are detected.

## Status

Working now: the Scout, the Writer, the Referee, and the overnight crew with crash recovery, all run from the command line.

In progress: pull requests gated by SonarQube, and the morning report.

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
    "testTimeoutMs": 60000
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
  }
}
```

`allowedTestDir` is the only place a new test may live. Temper rejects any run that changes files outside it.

The `crew` block is optional and the values above are the defaults. `passEnv` lists the names of environment variables to hand to Tirion, for example an API key for another provider. Never put the key itself in this file.

## Use

```
temper preflight        check the target repository
temper install-tooling  install Stryker into the target without saving it
temper scout            measure the mutation score and list surviving bugs
temper judge --mutant <id> --test <file>
                        run the Referee on one test and one bug
temper run              run the crew: write, judge and record a test per bug
temper status           show the run, the crew, the log tail and the ledger
temper recover          restore a source file left changed by a crash
temper verify           check the verdict log is intact
```

`temper run` accepts `--hours <n>`, `--max-mutants <n>` and `--new`. Without `--new` it resumes the last run.

## Run overnight

```
scripts/overnight.sh temper.config.json 8
```

This keeps the Mac awake with `caffeinate`, runs the crew for 8 hours, and starts it again after 30 minutes if Tirion hits a usage limit. Keep the lid open and the charger plugged in, because a closed lid still sleeps the Mac. The run log is written to `runs/`, one timestamped line per event.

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
- Only Jest targets are supported.

## License

MIT
