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
    const path = await writeConfig({ ...withTarget({}), stateDir: "state" });
    expect(loadConfig(path)).toEqual({
      repoDir: join(dir, "x"),
      stateDir: join(confDir, "state"),
      runner: "jest",
      env: { TZ: "UTC" },
      mutate: ["src/**/*.ts"],
      allowedTestDir: "tests/mutants",
      tsconfig: "tsconfig.json",
      testTimeoutMs: 60000,
    });
  });

  it("applies defaults for state directory, env, tsconfig and timeout", async () => {
    const path = await writeConfig({
      target: { repoDir: "/abs/repo", runner: "jest", mutate: ["a.ts"], allowedTestDir: "t" },
    });
    expect(loadConfig(path)).toEqual({
      repoDir: "/abs/repo",
      stateDir: join(confDir, ".temper-state"),
      runner: "jest",
      env: {},
      mutate: ["a.ts"],
      allowedTestDir: "t",
      tsconfig: null,
      testTimeoutMs: 60000,
    });
  });

  it("accepts an explicit null tsconfig", async () => {
    expect(loadConfig(await writeConfig(withTarget({ tsconfig: null }))).tsconfig).toBeNull();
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

  it("rejects a stateDir that is not a string", async () => {
    const path = await writeConfig({ ...withTarget({}), stateDir: 5 });
    expect(() => loadConfig(path)).toThrow(/stateDir must be a non-empty string/);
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
