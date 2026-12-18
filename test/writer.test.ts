import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildPrompt,
  createWriter,
  resolveCommand,
  writerPreflight,
  WriterUnavailableError,
  type WriterOptions,
  type WriterRequest,
} from "../src/writer.js";
import type { Mutant } from "../src/types.js";

const FAKE_TIRION = `
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const argv = process.argv.slice(2);
if (argv.includes("--version")) process.exit(0);
const repoDir = argv[argv.indexOf("--cd") + 1];
const prompt = readFileSync(0, "utf8");
const line = prompt.split("\\n").find((text) => text.startsWith("TEST FILE: "));
const testFile = line.slice("TEST FILE: ".length).trim();
const mode = process.env.FAKE_MODE ?? "ok";
if (process.env.FAKE_ENV_FILE) writeFileSync(process.env.FAKE_ENV_FILE, JSON.stringify(process.env));
if (process.env.FAKE_PROMPT_FILE) writeFileSync(process.env.FAKE_PROMPT_FILE, prompt);

function report(status, fields) {
  console.log(JSON.stringify({ schema_version: 1, outcome: { status }, ...fields }));
}

function writeTest() {
  const path = join(repoDir, testFile);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, "test('widget', () => {});\\n");
}

function deniedFirst(times) {
  const counter = process.env.FAKE_COUNTER;
  const calls = existsSync(counter) ? Number(readFileSync(counter, "utf8")) : 0;
  writeFileSync(counter, String(calls + 1));
  return calls < times;
}

function limitedOnce() {
  const counter = process.env.FAKE_COUNTER;
  const calls = existsSync(counter) ? Number(readFileSync(counter, "utf8")) : 0;
  writeFileSync(counter, String(calls + 1));
  return calls === 0;
}

const usage = { usage: { turn: { input_tokens: 11, output_tokens: 22 } } };
const DENIED = "non-interactive prompt requested permission; this permission needs an explicit non-interactive choice";
if (mode === "exit75") process.exit(75);
else if (mode === "denied_always" || (mode === "denied_once" && deniedFirst(1)) || (mode === "denied_twice" && deniedFirst(2))) {
  console.error("permission: shell, denied under fail-on-ask: unbounded command");
  report("failed", { exit_code: 1, error: DENIED });
} else if (mode === "equivalent") {
  report("completed", { exit_code: 0, session_id: "sess-4", final_text: "EQUIVALENT:   the flag is\\nalways overwritten before it is read  " });
} else if (mode === "equivalent_empty") {
  report("completed", { exit_code: 0, final_text: "EQUIVALENT:" });
} else if (mode === "equivalent_but_wrote") {
  writeTest();
  report("completed", { exit_code: 0, final_text: "EQUIVALENT: but here is a test anyway" });
}
else if (mode === "failed") report("failed", { exit_code: 1, error: "tests crashed" });
else if (mode === "limit" || (mode === "limit_once" && limitedOnce())) {
  report("failed", { exit_code: 1, error: "usage limit reached" });
} else if (mode === "no_file") report("completed", { exit_code: 0, session_id: "sess-2" });
else if (mode === "noisy") {
  console.error("rate limit hit, retrying in 2s");
  writeTest();
  report("completed", { exit_code: 0, session_id: "sess-3", ...usage });
} else {
  writeTest();
  report("completed", { exit_code: 0, session_id: "sess-1", ...usage });
}
`;

const ENV_NAMES = [
  "USER",
  "LOGNAME",
  "TEMPER_TEST_SECRET",
  "TEMPER_TEST_MISSING",
  "FAKE_MODE",
  "FAKE_COUNTER",
  "FAKE_ENV_FILE",
  "FAKE_PROMPT_FILE",
];

const MUTANT: Mutant = {
  id: "1",
  file: "src/widget.ts",
  mutator: "EqualityOperator",
  replacement: "!==",
  start: { line: 3, column: 5 },
  end: { line: 3, column: 8 },
  status: "Survived",
  original: "===",
};

let dir: string;
let repo: string;
let fakeScript: string;
let saved: Record<string, string | undefined>;
let sleeps: number[];

function setEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

function writeSource(lines: number): Promise<void> {
  const text = Array.from({ length: lines }, (_, i) => `const line${i + 1} = ${i + 1};`).join("\n");
  return writeFile(join(repo, "src", "widget.ts"), text);
}

function options(extra: Partial<WriterOptions> = {}): WriterOptions {
  return {
    command: process.execPath,
    commandArgs: [fakeScript],
    provider: "claude_code",
    model: "test-model",
    timeoutSec: 60,
    passEnv: ["FAKE_MODE", "FAKE_COUNTER", "FAKE_ENV_FILE", "FAKE_PROMPT_FILE"],
    stateDir: join(dir, "state"),
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    ...extra,
  };
}

function request(extra: Partial<WriterRequest> = {}): WriterRequest {
  return { repoDir: repo, mutant: MUTANT, testFile: "test/widget.test.ts", attempt: 1, ...extra };
}

beforeEach(async () => {
  saved = Object.fromEntries(ENV_NAMES.map((name) => [name, process.env[name]]));
  dir = await mkdtemp(join(tmpdir(), "temper-writer-"));
  repo = join(dir, "repo");
  await mkdir(join(repo, "src"), { recursive: true });
  await writeSource(10);
  fakeScript = join(dir, "fake-tirion.mjs");
  await writeFile(fakeScript, FAKE_TIRION);
  sleeps = [];
  setEnv("FAKE_MODE", "ok");
  setEnv("FAKE_COUNTER", join(dir, "counter"));
  setEnv("FAKE_ENV_FILE", join(dir, "env.json"));
  setEnv("FAKE_PROMPT_FILE", join(dir, "prompt.txt"));
});

afterEach(async () => {
  for (const name of ENV_NAMES) setEnv(name, saved[name]);
  await rm(dir, { recursive: true, force: true });
});

describe("createWriter", () => {
  it("parses the session id and tokens of a written test", async () => {
    const result = await createWriter(options()).write(request());
    expect(result).toMatchObject({
      status: "written",
      testFile: "test/widget.test.ts",
      sessionId: "sess-1",
      inputTokens: 11,
      outputTokens: 22,
    });
    expect(existsSync(join(repo, "test/widget.test.ts"))).toBe(true);
  });

  it("reports no_file when the run completes without writing the test", async () => {
    setEnv("FAKE_MODE", "no_file");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("no_file");
    expect(result.sessionId).toBe("sess-2");
    expect(existsSync(join(repo, "test/widget.test.ts"))).toBe(false);
  });

  it("reports failed with the error text as a plain sentence", async () => {
    setEnv("FAKE_MODE", "failed");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("failed");
    expect(result.detail).toBe("Tirion failed: tests crashed.");
    expect(sleeps).toEqual([]);
  });

  it("does not wait when a completed run only mentions a rate limit on stderr", async () => {
    setEnv("FAKE_MODE", "noisy");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("written");
    expect(result.sessionId).toBe("sess-3");
    expect(sleeps).toEqual([]);
  });

  it("retries at once, without waiting, when Tirion is denied a permission", async () => {
    setEnv("FAKE_MODE", "denied_twice");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("written");
    expect(sleeps).toEqual([]);
    expect(await readFile(join(dir, "counter"), "utf8")).toBe("3");
  });

  it("gives up with a plain sentence after three permission denials", async () => {
    setEnv("FAKE_MODE", "denied_always");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("failed");
    expect(result.detail).toBe("Tirion asked for a permission that unattended runs refuse, 3 times in a row.");
    expect(sleeps).toEqual([]);
  });

  it("reports an equivalent-mutant claim with the reason on one line", async () => {
    setEnv("FAKE_MODE", "equivalent");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("equivalent");
    expect(result.detail).toBe("Tirion says this mutant is equivalent: the flag is always overwritten before it is read");
    expect(result.sessionId).toBe("sess-4");
    expect(existsSync(join(repo, "test/widget.test.ts"))).toBe(false);
  });

  it("says no reason given when the claim has none", async () => {
    setEnv("FAKE_MODE", "equivalent_empty");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("equivalent");
    expect(result.detail).toBe("Tirion says this mutant is equivalent: no reason given");
  });

  it("prefers a written test over an equivalent claim", async () => {
    setEnv("FAKE_MODE", "equivalent_but_wrote");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("written");
  });

  it("waits with the injected sleep and recovers after a usage limit", async () => {
    setEnv("FAKE_MODE", "limit_once");
    const result = await createWriter(options()).write(request());
    expect(result.status).toBe("written");
    expect(sleeps).toEqual([60_000]);
    expect(await readFile(join(dir, "counter"), "utf8")).toBe("2");
  });

  it("throws WriterUnavailableError once maxWaitMs is used up", async () => {
    setEnv("FAKE_MODE", "limit");
    const writer = createWriter(options({ maxWaitMs: 120_000 }));
    await expect(writer.write(request())).rejects.toBeInstanceOf(WriterUnavailableError);
    expect(sleeps).toEqual([60_000, 60_000]);
  });

  it("treats exit code 75 as unavailable", async () => {
    setEnv("FAKE_MODE", "exit75");
    const writer = createWriter(options({ maxWaitMs: 60_000 }));
    await expect(writer.write(request())).rejects.toBeInstanceOf(WriterUnavailableError);
    expect(sleeps).toEqual([60_000]);
  });
});

describe("worker environment", () => {
  it("gives the worker USER and LOGNAME but not an unrelated secret", async () => {
    process.env["USER"] = "tester";
    process.env["LOGNAME"] = "tester";
    process.env["TEMPER_TEST_SECRET"] = "hunter2";
    await createWriter(options()).write(request());
    const env = JSON.parse(await readFile(join(dir, "env.json"), "utf8")) as Record<string, string>;
    expect(env["USER"]).toBe("tester");
    expect(env["LOGNAME"]).toBe("tester");
    expect(env["TEMPER_TEST_SECRET"]).toBeUndefined();
    expect(env["TIRION_BUILD_PROVIDER_PROFILE"]).toBe("claude_code");
  });
});

describe("resolveCommand", () => {
  async function tool(folder: string, name: string, mode: number): Promise<string> {
    const path = join(dir, folder, name);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, "#!/bin/sh\n", { mode });
    return path;
  }

  it("turns a plain command name into the full path found on PATH", async () => {
    const found = await tool("bin-b", "mytool", 0o755);
    const path = [join(dir, "bin-a"), join(dir, "bin-b")].join(delimiter);
    expect(resolveCommand("mytool", path)).toBe(found);
  });

  it("takes the first folder on PATH that has the command", async () => {
    const first = await tool("bin-a", "mytool", 0o755);
    await tool("bin-b", "mytool", 0o755);
    expect(resolveCommand("mytool", [join(dir, "bin-a"), join(dir, "bin-b")].join(delimiter))).toBe(first);
  });

  it("skips a file that is not executable and a folder with the same name", async () => {
    await tool("bin-a", "mytool", 0o644);
    await mkdir(join(dir, "bin-b", "mytool"), { recursive: true });
    const path = [join(dir, "bin-a"), join(dir, "bin-b")].join(delimiter);
    expect(resolveCommand("mytool", path)).toBe("mytool");
  });

  it("leaves a command with a slash and a command that is not found unchanged", () => {
    expect(resolveCommand("/opt/tools/mytool", join(dir, "bin-a"))).toBe("/opt/tools/mytool");
    expect(resolveCommand("./mytool", join(dir, "bin-a"))).toBe("./mytool");
    expect(resolveCommand("missing-tool", join(dir, "nowhere"))).toBe("missing-tool");
    expect(resolveCommand("mytool", undefined)).toBe("mytool");
    expect(resolveCommand("mytool", "")).toBe("mytool");
  });
});

describe("source context in the prompt", () => {
  async function promptSeen(): Promise<string> {
    await createWriter(options()).write(request());
    return readFile(join(dir, "prompt.txt"), "utf8");
  }

  it("shows the lines around a mutant near the start of the file", async () => {
    await writeSource(40);
    const prompt = await promptSeen();
    expect(prompt).toContain("1: const line1 = 1;");
    expect(prompt).toContain("15: const line15 = 15;");
    expect(prompt).not.toContain("16: const line16");
  });

  it("shows the lines around a mutant near the end of the file", async () => {
    await writeSource(40);
    const mutant = { ...MUTANT, start: { line: 39, column: 1 }, end: { line: 39, column: 4 } };
    await createWriter(options()).write(request({ mutant }));
    const prompt = await readFile(join(dir, "prompt.txt"), "utf8");
    expect(prompt).toContain("27: const line27 = 27;");
    expect(prompt).toContain("40: const line40 = 40;");
    expect(prompt).not.toContain("26: const line26");
  });

  it("says the source is unavailable when the mutant file cannot be read", async () => {
    await rm(join(repo, "src", "widget.ts"));
    await promptSeen();
    expect(await readFile(join(dir, "prompt.txt"), "utf8")).toContain("(source not available)");
  });
});

describe("buildPrompt", () => {
  it("states every labelled fact and the rules", () => {
    const prompt = buildPrompt(request({ attempt: 3 }), "3: const x = 1;");
    expect(prompt).toContain("TEST FILE: test/widget.test.ts");
    expect(prompt).toContain("MUTANT FILE: src/widget.ts");
    expect(prompt).toContain("MUTANT LINE: 3");
    expect(prompt).toContain("MUTATOR: EqualityOperator");
    expect(prompt).toContain("ORIGINAL TEXT: ===");
    expect(prompt).toContain("REPLACEMENT TEXT: !==");
    expect(prompt).toContain("ATTEMPT: 3");
    expect(prompt).toContain("3: const x = 1;");
    expect(prompt).toContain("1. Create or overwrite only the TEST FILE");
    expect(prompt).toContain("7. Run only plain shell commands such as npx jest <file>");
    expect(prompt).toContain("8. If you conclude that no test can tell the mutant from the original");
    expect(prompt).toContain("starts with EQUIVALENT: followed by the reason");
    expect(prompt).toContain("9. Otherwise reply with one short sentence.");
    expect(prompt).toContain("Jest test written in TypeScript");
    expect(prompt).not.toContain("Previous attempt");
  });

  it("adds the feedback paragraph only when feedback is given", () => {
    const prompt = buildPrompt(request({ feedback: "no assertions" }), "ctx");
    expect(prompt).toContain("Previous attempt: no assertions. The old test file is still on disk; rewrite it.");
  });
});

describe("writerPreflight", () => {
  it("passes when the command runs with --version", async () => {
    const checks = await writerPreflight(options());
    expect(checks[0]).toMatchObject({ name: "tirion", status: "ok" });
  });

  it("fails when the command does not exist", async () => {
    const checks = await writerPreflight(options({ command: join(dir, "no-such-tirion"), commandArgs: [] }));
    expect(checks[0]).toMatchObject({ name: "tirion", status: "fail" });
  });

  it("passes the claude login check when USER and LOGNAME are set", async () => {
    process.env["USER"] = "tester";
    process.env["LOGNAME"] = "tester";
    const checks = await writerPreflight(options());
    expect(checks[1]).toMatchObject({ name: "claude login env", status: "ok" });
  });

  it("fails the claude login check when USER is missing", async () => {
    delete process.env["USER"];
    process.env["LOGNAME"] = "tester";
    const checks = await writerPreflight(options());
    expect(checks[1]).toMatchObject({ name: "claude login env", status: "fail" });
    expect(checks[1]?.detail).toContain("USER not set");
  });

  it("warns when a passEnv name is missing for another provider", async () => {
    const checks = await writerPreflight(
      options({ provider: "openrouter", passEnv: ["TEMPER_TEST_MISSING"] }),
    );
    expect(checks[1]).toMatchObject({ name: "provider", status: "warn" });
    expect(checks[1]?.detail).toContain("TEMPER_TEST_MISSING");
  });

  it("passes the provider check when every passEnv name is set", async () => {
    process.env["TEMPER_TEST_MISSING"] = "set";
    const checks = await writerPreflight(
      options({ provider: "openrouter", passEnv: ["TEMPER_TEST_MISSING"] }),
    );
    expect(checks[1]).toMatchObject({ name: "provider", status: "ok" });
  });
});
