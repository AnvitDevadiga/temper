import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const TARGET = {
  repoDir: "../x",
  runner: "jest",
  env: { TZ: "UTC" },
  mutate: ["src/**/*.ts"],
  allowedTestDir: "tests/mutants",
  tsconfig: "tsconfig.json",
  testTimeoutMs: 60000,
};

const DEFAULT_CREW = {
  maxMutants: 200,
  maxHours: null,
  maxAttempts: 2,
  pauseMs: 0,
  writer: {
    command: "tirion",
    commandArgs: [],
    provider: "claude_code",
    model: "claude-haiku-5-5",
    timeoutSec: 600,
    passEnv: [],
  },
};

let dir: string;
let confDir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "temper-config-"));
  confDir = join(dir, "conf");
  await mkdir(confDir);
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function writeConfig(body: unknown): Promise<string> {
  const path = join(confDir, "temper.json");
  await writeFile(path, typeof body === "string" ? body : JSON.stringify(body));
  return path;
}

function withTarget(patch: Record<string, unknown>): Record<string, unknown> {
  return { target: { ...TARGET, ...patch } };
}

describe("loadConfig", () => {
  it("reads every field and resolves relative paths against the config directory", async () => {
    const path = await writeConfig({ ...withTarget({}), stateDir: "state", runsDir: "logs" });
    expect(loadConfig(path)).toEqual({
      repoDir: join(dir, "x"),
      stateDir: join(confDir, "state"),
      runsDir: join(confDir, "logs"),
      runner: "jest",
      env: { TZ: "UTC" },
      mutate: ["src/**/*.ts"],
      allowedTestDir: "tests/mutants",
      tsconfig: "tsconfig.json",
      testTimeoutMs: 60000,
      concurrency: null,
      checks: [],
      format: null,
      crew: DEFAULT_CREW,
      publish: null,
    });
  });

  it("applies defaults for state directory, env, tsconfig and timeout", async () => {
    const path = await writeConfig({
      target: { repoDir: "/abs/repo", runner: "jest", mutate: ["a.ts"], allowedTestDir: "t" },
    });
    expect(loadConfig(path)).toEqual({
      repoDir: "/abs/repo",
      stateDir: join(confDir, ".temper-state"),
      runsDir: join(confDir, "runs"),
      runner: "jest",
      env: {},
      mutate: ["a.ts"],
      allowedTestDir: "t",
      tsconfig: null,
      testTimeoutMs: 60000,
      concurrency: null,
      checks: [],
      format: null,
      crew: DEFAULT_CREW,
      publish: null,
    });
  });

  it("reads crew overrides and keeps unset crew fields at their defaults", async () => {
    const path = await writeConfig({
      ...withTarget({}),
      crew: {
        maxMutants: 5,
        maxHours: 2.5,
        maxAttempts: 5,
        pauseMs: 1000,
        writer: { command: "/opt/tirion", commandArgs: ["--fast"], timeoutSec: 30, passEnv: ["ANTHROPIC_KEY"] },
      },
    });
    expect(loadConfig(path).crew).toEqual({
      maxMutants: 5,
      maxHours: 2.5,
      maxAttempts: 5,
      pauseMs: 1000,
      writer: {
        command: "/opt/tirion",
        commandArgs: ["--fast"],
        provider: "claude_code",
        model: "claude-haiku-5-5",
        timeoutSec: 30,
        passEnv: ["ANTHROPIC_KEY"],
      },
    });
  });

  it("accepts a null maxHours as no deadline", async () => {
    const path = await writeConfig({ ...withTarget({}), crew: { maxHours: null } });
    expect(loadConfig(path).crew.maxHours).toBeNull();
  });

  it("accepts an explicit null tsconfig", async () => {
    expect(loadConfig(await writeConfig(withTarget({ tsconfig: null }))).tsconfig).toBeNull();
  });

  it("reads a publish section and fills its defaults", async () => {
    const path = await writeConfig({ ...withTarget({}), publish: { repo: "anvit/temper" } });
    expect(loadConfig(path).publish).toEqual({
      repo: "anvit/temper",
      baseBranch: "main",
      requiredCheck: "SonarQube",
      checkTimeoutMin: 45,
      pollSeconds: 30,
      merge: false,
      maxPulls: 100,
      branchPrefix: "temper",
    });
  });

  it("merges only when merge is set to true", async () => {
    const path = await writeConfig({ ...withTarget({}), publish: { repo: "a/b", merge: true } });
    expect(loadConfig(path).publish?.merge).toBe(true);
  });

  it("leaves merge off when the publish section does not mention it", async () => {
    const path = await writeConfig({ ...withTarget({}), publish: { repo: "a/b" } });
    expect(loadConfig(path).publish?.merge).toBe(false);
  });

  it("reads every publish field", async () => {
    const publish = {
      repo: "a.b/c-d",
      baseBranch: "dev",
      requiredCheck: "Sonar",
      checkTimeoutMin: 5,
      pollSeconds: 1,
      merge: false,
      maxPulls: 3,
      branchPrefix: "temper-pass2",
    };
    expect(loadConfig(await writeConfig({ ...withTarget({}), publish })).publish).toEqual(publish);
  });

  const PUBLISH_VIOLATIONS: Array<[string, unknown, RegExp]> = [
    ["a publish that is not an object", [], /publish must be an object/],
    ["a publish without a repo", {}, /publish\.repo must be owner\/name/],
    ["a repo without a slash", { repo: "temper" }, /publish\.repo must be owner\/name/],
    ["a repo that is a URL", { repo: "https://github.com/a/b" }, /publish\.repo must be owner\/name/],
    ["an empty baseBranch", { repo: "a/b", baseBranch: "" }, /publish\.baseBranch must be a non-empty string/],
    ["an empty requiredCheck", { repo: "a/b", requiredCheck: "" }, /publish\.requiredCheck must be a non-empty string/],
    ["a zero checkTimeoutMin", { repo: "a/b", checkTimeoutMin: 0 }, /publish\.checkTimeoutMin must be a positive integer/],
    ["a fractional pollSeconds", { repo: "a/b", pollSeconds: 1.5 }, /publish\.pollSeconds must be a positive integer/],
    ["a zero maxPulls", { repo: "a/b", maxPulls: 0 }, /publish\.maxPulls must be a positive integer/],
    ["a branch prefix that is not a string", { repo: "a/b", branchPrefix: 5 }, /publish\.branchPrefix must be a non-empty string/],
    ["an empty branch prefix", { repo: "a/b", branchPrefix: "" }, /publish\.branchPrefix must be a non-empty string/],
    ["a branch prefix with a slash", { repo: "a/b", branchPrefix: "x/y" }, /publish\.branchPrefix must be one safe branch name part/],
    ["a branch prefix starting with a dash", { repo: "a/b", branchPrefix: "-x" }, /publish\.branchPrefix must be one safe branch name part/],
    ["a branch prefix with two dots", { repo: "a/b", branchPrefix: "a..b" }, /publish\.branchPrefix must be one safe branch name part/],
    ["a branch prefix ending in a dot", { repo: "a/b", branchPrefix: "x." }, /publish\.branchPrefix must be one safe branch name part/],
    ["a branch prefix ending in .lock", { repo: "a/b", branchPrefix: "x.lock" }, /publish\.branchPrefix must be one safe branch name part/],
    ["a merge that is not a boolean", { repo: "a/b", merge: "yes" }, /publish\.merge must be true or false/],
  ];

  it.each(PUBLISH_VIOLATIONS)("rejects %s", async (_name, publish, message) => {
    const path = await writeConfig({ ...withTarget({}), publish });
    expect(() => loadConfig(path)).toThrow(message);
  });

  const RULE_VIOLATIONS: Array<[string, Record<string, unknown>, RegExp]> = [
    ["a missing repoDir", { repoDir: undefined }, /target\.repoDir must be a non-empty string/],
    ["an empty repoDir", { repoDir: "" }, /target\.repoDir must be a non-empty string/],
    ["a runner other than jest", { runner: "mocha" }, /target\.runner must be "jest"/],
    ["a missing runner", { runner: undefined }, /target\.runner must be "jest"/],
    ["an empty mutate list", { mutate: [] }, /target\.mutate must be a non-empty array of strings/],
    ["a mutate string instead of an array", { mutate: "src/**" }, /target\.mutate must be a non-empty array of strings/],
    ["a mutate list with a non-string", { mutate: [1] }, /target\.mutate must be a non-empty array of strings/],
    ["a missing allowedTestDir", { allowedTestDir: undefined }, /target\.allowedTestDir must be a non-empty string/],
    ["an absolute allowedTestDir", { allowedTestDir: "/tmp/tests" }, /target\.allowedTestDir must be relative/],
    ["an allowedTestDir starting with ..", { allowedTestDir: "../tests" }, /target\.allowedTestDir must be relative/],
    ["an allowedTestDir with .. inside", { allowedTestDir: "tests/../../etc" }, /target\.allowedTestDir must be relative/],
    ["an env that is not an object", { env: ["TZ"] }, /target\.env must be an object/],
    ["an env value that is not a string", { env: { TZ: 1 } }, /target\.env\.TZ must be a string/],
    ["a zero timeout", { testTimeoutMs: 0 }, /target\.testTimeoutMs must be a positive integer/],
    ["a fractional timeout", { testTimeoutMs: 1.5 }, /target\.testTimeoutMs must be a positive integer/],
    ["a tsconfig that is a number", { tsconfig: 3 }, /target\.tsconfig must be a non-empty string/],
  ];

  it.each(RULE_VIOLATIONS)("rejects %s", async (_name, patch, message) => {
    const path = await writeConfig(withTarget(patch));
    expect(() => loadConfig(path)).toThrow(message);
  });

  const CREW_VIOLATIONS: Array<[string, unknown, RegExp]> = [
    ["a crew that is not an object", [], /crew must be an object/],
    ["a zero maxMutants", { maxMutants: 0 }, /crew\.maxMutants must be a positive integer/],
    ["a fractional maxMutants", { maxMutants: 2.5 }, /crew\.maxMutants must be a positive integer/],
    ["a zero maxHours", { maxHours: 0 }, /crew\.maxHours must be a positive number or null/],
    ["a negative maxHours", { maxHours: -1 }, /crew\.maxHours must be a positive number or null/],
    ["a string maxHours", { maxHours: "2" }, /crew\.maxHours must be a positive number or null/],
    ["maxAttempts of zero", { maxAttempts: 0 }, /crew\.maxAttempts must be an integer from 1 to 5/],
    ["maxAttempts above five", { maxAttempts: 6 }, /crew\.maxAttempts must be an integer from 1 to 5/],
    ["a fractional maxAttempts", { maxAttempts: 1.5 }, /crew\.maxAttempts must be an integer from 1 to 5/],
    ["a negative pauseMs", { pauseMs: -1 }, /crew\.pauseMs must be an integer of at least 0/],
    ["a fractional pauseMs", { pauseMs: 0.5 }, /crew\.pauseMs must be an integer of at least 0/],
    ["a writer that is not an object", { writer: "tirion" }, /crew\.writer must be an object/],
    ["an empty writer command", { writer: { command: "" } }, /crew\.writer\.command must be a non-empty string/],
    ["an empty writer provider", { writer: { provider: "" } }, /crew\.writer\.provider must be a non-empty string/],
    ["an empty writer model", { writer: { model: "" } }, /crew\.writer\.model must be a non-empty string/],
    ["a writer commandArgs string", { writer: { commandArgs: "--x" } }, /crew\.writer\.commandArgs must be an array of strings/],
    ["a writer commandArgs with a number", { writer: { commandArgs: [1] } }, /crew\.writer\.commandArgs must be an array of strings/],
    ["a zero writer timeout", { writer: { timeoutSec: 0 } }, /crew\.writer\.timeoutSec must be a positive integer/],
    ["a fractional writer timeout", { writer: { timeoutSec: 1.5 } }, /crew\.writer\.timeoutSec must be a positive integer/],
    ["a passEnv that is a value rather than a name", { writer: { passEnv: ["sk-abc=123"] } }, /crew\.writer\.passEnv must be an array of environment variable names/],
    ["a passEnv name starting with a digit", { writer: { passEnv: ["1KEY"] } }, /crew\.writer\.passEnv must be an array of environment variable names/],
    ["a passEnv that is not a list", { writer: { passEnv: "KEY" } }, /crew\.writer\.passEnv must be an array of environment variable names/],
  ];

  it.each(CREW_VIOLATIONS)("rejects %s", async (_name, crew, message) => {
    const path = await writeConfig({ ...withTarget({}), crew });
    expect(() => loadConfig(path)).toThrow(message);
  });

  it("rejects a stateDir that is not a string", async () => {
    const path = await writeConfig({ ...withTarget({}), stateDir: 5 });
    expect(() => loadConfig(path)).toThrow(/stateDir must be a non-empty string/);
  });

  it("rejects a runsDir that is not a string", async () => {
    const path = await writeConfig({ ...withTarget({}), runsDir: [] });
    expect(() => loadConfig(path)).toThrow(/runsDir must be a non-empty string/);
  });

  it("rejects a config without a target object", async () => {
    const path = await writeConfig({});
    expect(() => loadConfig(path)).toThrow(/target must be an object/);
  });

  it("rejects a config whose top level is not an object", async () => {
    const path = await writeConfig([]);
    expect(() => loadConfig(path)).toThrow(/config must be an object/);
  });

  it("reports a missing file", () => {
    expect(() => loadConfig(join(confDir, "absent.json"))).toThrow(/config file not found/);
  });

  it("reports invalid JSON", async () => {
    const path = await writeConfig("{ not json");
    expect(() => loadConfig(path)).toThrow(/is not valid JSON/);
  });
});

describe("loadConfig repository checks", () => {
  it("gives an empty list when checks is missing", async () => {
    expect(loadConfig(await writeConfig(withTarget({})))).toMatchObject({ checks: [] });
  });

  it("reads checks and defaults timeoutMs to null", async () => {
    const checks = [
      { name: "types", command: "tsc", args: ["--noEmit"] },
      { name: "lint", command: "eslint", args: ["{testFile}"], timeoutMs: 5000 },
    ];
    expect(loadConfig(await writeConfig(withTarget({ checks }))).checks).toEqual([
      { name: "types", command: "tsc", args: ["--noEmit"], timeoutMs: null },
      { name: "lint", command: "eslint", args: ["{testFile}"], timeoutMs: 5000 },
    ]);
  });

  const CHECK_VIOLATIONS: Array<[string, unknown, RegExp]> = [
    ["checks that is not an array", {}, /target\.checks must be an array/],
    ["an entry that is not an object", ["tsc"], /target\.checks\[0\] must be an object/],
    ["a check without a name", [{ command: "tsc", args: [] }], /target\.checks\[0\]\.name must be a non-empty string/],
    ["a check without a command", [{ name: "types", args: [] }], /target\.checks\[0\]\.command must be a non-empty string/],
    ["a check without args", [{ name: "types", command: "tsc" }], /target\.checks\[0\]\.args must be an array of strings/],
    ["args with a non-string", [{ name: "types", command: "tsc", args: [1] }], /target\.checks\[0\]\.args must be an array of strings/],
    ["a zero timeoutMs", [{ name: "types", command: "tsc", args: [], timeoutMs: 0 }], /target\.checks\[0\]\.timeoutMs must be a positive integer/],
    ["a fractional timeoutMs", [{ name: "types", command: "tsc", args: [], timeoutMs: 1.5 }], /target\.checks\[0\]\.timeoutMs must be a positive integer/],
    ["a string timeoutMs", [{ name: "types", command: "tsc", args: [], timeoutMs: "5" }], /target\.checks\[0\]\.timeoutMs must be a positive integer/],
  ];

  it.each(CHECK_VIOLATIONS)("rejects %s", async (_name, checks, message) => {
    const path = await writeConfig(withTarget({ checks }));
    expect(() => loadConfig(path)).toThrow(message);
  });
});

describe("target.format", () => {
  it("is null when format is missing", async () => {
    expect(loadConfig(await writeConfig(withTarget({}))).format).toBeNull();
  });

  it("is null when format is explicitly null", async () => {
    expect(loadConfig(await writeConfig(withTarget({ format: null }))).format).toBeNull();
  });

  it("reads a format and defaults timeoutMs to null", async () => {
    const format = { name: "prettier", command: "prettier", args: ["--write", "{testFile}"] };
    expect(loadConfig(await writeConfig(withTarget({ format }))).format).toEqual({
      name: "prettier",
      command: "prettier",
      args: ["--write", "{testFile}"],
      timeoutMs: null,
    });
  });

  it("keeps a given timeoutMs", async () => {
    const format = { name: "prettier", command: "prettier", args: ["{testFile}"], timeoutMs: 5000 };
    expect(loadConfig(await writeConfig(withTarget({ format }))).format?.timeoutMs).toBe(5000);
  });

  const FORMAT_VIOLATIONS: Array<[string, unknown, RegExp]> = [
    ["a format that is a string", "prettier", /target\.format must be an object/],
    ["a format that is an array", [], /target\.format must be an object/],
    ["a format without a name", { command: "prettier", args: [] }, /target\.format\.name must be a non-empty string/],
    ["a format without a command", { name: "prettier", args: [] }, /target\.format\.command must be a non-empty string/],
    ["a format without args", { name: "prettier", command: "prettier" }, /target\.format\.args must be an array of strings/],
    ["a format with args that is not an array", { name: "prettier", command: "prettier", args: "--write" }, /target\.format\.args must be an array of strings/],
    ["a format whose args contain a number", { name: "prettier", command: "prettier", args: [1] }, /target\.format\.args must be an array of strings/],
    ["a zero timeoutMs", { name: "prettier", command: "prettier", args: [], timeoutMs: 0 }, /target\.format\.timeoutMs must be a positive integer/],
    ["a negative timeoutMs", { name: "prettier", command: "prettier", args: [], timeoutMs: -1 }, /target\.format\.timeoutMs must be a positive integer/],
    ["a fractional timeoutMs", { name: "prettier", command: "prettier", args: [], timeoutMs: 1.5 }, /target\.format\.timeoutMs must be a positive integer/],
    ["a string timeoutMs", { name: "prettier", command: "prettier", args: [], timeoutMs: "5" }, /target\.format\.timeoutMs must be a positive integer/],
  ];

  it.each(FORMAT_VIOLATIONS)("rejects %s", async (_name, format, message) => {
    const path = await writeConfig(withTarget({ format }));
    expect(() => loadConfig(path)).toThrow(message);
  });
});

describe("target.concurrency", () => {
  it("is null when concurrency is missing", async () => {
    expect(loadConfig(await writeConfig(withTarget({}))).concurrency).toBeNull();
  });

  it("is null when concurrency is explicitly null", async () => {
    expect(loadConfig(await writeConfig(withTarget({ concurrency: null }))).concurrency).toBeNull();
  });

  it.each([1, 3, 16])("keeps %d workers", async (concurrency) => {
    expect(loadConfig(await writeConfig(withTarget({ concurrency }))).concurrency).toBe(concurrency);
  });

  it.each([0, -1, 1.5, "3", true, [], {}])("rejects %j", async (concurrency) => {
    const path = await writeConfig(withTarget({ concurrency }));
    expect(() => loadConfig(path)).toThrow("target.concurrency must be a positive integer");
  });
});
