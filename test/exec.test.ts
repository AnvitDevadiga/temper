import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand, type ExecOptions } from "../src/exec.js";

let cwd: string;

beforeEach(async () => {
  cwd = await mkdtemp(join(tmpdir(), "temper-exec-"));
});

afterEach(async () => {
  await rm(cwd, { recursive: true, force: true });
});

function node(script: string, extra: Partial<ExecOptions> = {}): ExecOptions {
  return { command: process.execPath, args: ["-e", script], cwd, timeoutMs: 10_000, ...extra };
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitUntilDead(pid: number): Promise<boolean> {
  for (let i = 0; i < 50; i++) {
    if (!isAlive(pid)) return true;
    await new Promise((r) => setTimeout(r, 50));
  }
  return false;
}

describe("runCommand", () => {
  it("captures output and exit code on success", async () => {
    const result = await runCommand(node("process.stdout.write('out'); process.stderr.write('err')"));
    expect(result).toMatchObject({ exitCode: 0, signal: null, stdout: "out", stderr: "err", timedOut: false });
    expect(result.spawnError).toBeUndefined();
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it("reports a non-zero exit code", async () => {
    const result = await runCommand(node("process.exit(3)"));
    expect(result).toMatchObject({ exitCode: 3, timedOut: false });
  });

  it("reports the signal when the child kills itself", async () => {
    const result = await runCommand(node("process.kill(process.pid, 'SIGTERM')"));
    expect(result).toMatchObject({ exitCode: null, signal: "SIGTERM", timedOut: false });
  });

  it("runs in the requested directory", async () => {
    const result = await runCommand(node("process.stdout.write(process.cwd())"));
    expect(result.stdout.endsWith(cwd.split("/").pop() as string)).toBe(true);
  });

  it("kills the whole process group on timeout", async () => {
    const script = `
      const { spawn } = require("node:child_process");
      const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
      process.stdout.write(String(child.pid));
      setInterval(() => {}, 1000);
    `;
    const result = await runCommand(node(script, { timeoutMs: 1500 }));
    expect(result.timedOut).toBe(true);
    expect(result.exitCode).toBeNull();
    expect(result.signal).toBe("SIGKILL");
    const grandchild = Number(result.stdout);
    expect(grandchild).toBeGreaterThan(0);
    expect(await waitUntilDead(grandchild)).toBe(true);
  });

  it("resolves with spawnError when the command does not exist", async () => {
    const result = await runCommand({ command: "temper-no-such-command", args: [], cwd, timeoutMs: 5000 });
    expect(result.exitCode).toBeNull();
    expect(result.timedOut).toBe(false);
    expect(result.spawnError).toContain("ENOENT");
  });

  it("resolves with spawnError when spawn throws synchronously", async () => {
    const result = await runCommand({ command: process.execPath, args: ["bad\0arg"], cwd, timeoutMs: 5000 });
    expect(result.exitCode).toBeNull();
    expect(result.spawnError).toBeDefined();
  });

  it("merges env over the inherited environment by default", async () => {
    process.env["TEMPER_EXEC_PARENT"] = "parent";
    try {
      const script = "process.stdout.write([process.env.TEMPER_EXEC_PARENT, process.env.TEMPER_EXEC_CHILD].join(','))";
      const result = await runCommand(node(script, { env: { TEMPER_EXEC_CHILD: "child" } }));
      expect(result.stdout).toBe("parent,child");
    } finally {
      delete process.env["TEMPER_EXEC_PARENT"];
    }
  });

  it("lets env override inherited variables", async () => {
    process.env["TEMPER_EXEC_OVERRIDE"] = "old";
    try {
      const result = await runCommand(
        node("process.stdout.write(process.env.TEMPER_EXEC_OVERRIDE)", { env: { TEMPER_EXEC_OVERRIDE: "new" } }),
      );
      expect(result.stdout).toBe("new");
    } finally {
      delete process.env["TEMPER_EXEC_OVERRIDE"];
    }
  });

  it("passes only env and PATH when inheritEnv is false", async () => {
    process.env["TEMPER_EXEC_PARENT"] = "parent";
    try {
      const script = "process.stdout.write(JSON.stringify({ p: process.env.TEMPER_EXEC_PARENT ?? null, c: process.env.TEMPER_EXEC_CHILD, path: process.env.PATH }))";
      const result = await runCommand(node(script, { env: { TEMPER_EXEC_CHILD: "child" }, inheritEnv: false }));
      expect(JSON.parse(result.stdout)).toEqual({ p: null, c: "child", path: process.env["PATH"] });
    } finally {
      delete process.env["TEMPER_EXEC_PARENT"];
    }
  });

  it("caps captured output at 10 MB per stream", async () => {
    const script = `
      const chunk = "a".repeat(1024 * 1024);
      for (let i = 0; i < 12; i++) { process.stdout.write(chunk); process.stderr.write(chunk); }
    `;
    const result = await runCommand(node(script));
    expect(result.exitCode).toBe(0);
    expect(result.stdout.length).toBe(10 * 1024 * 1024);
    expect(result.stderr.length).toBe(10 * 1024 * 1024);
  });
});
