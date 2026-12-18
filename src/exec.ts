import { spawn, type ChildProcess } from "node:child_process";

export interface ExecOptions {
  command: string;
  args: string[];
  cwd: string;
  env?: Record<string, string>;
  timeoutMs: number;
  inheritEnv?: boolean;
}

export interface ExecResult {
  exitCode: number | null;
  signal: string | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  durationMs: number;
  spawnError?: string;
}

const OUTPUT_CAP_BYTES = 10 * 1024 * 1024;

class CappedOutput {
  private readonly chunks: Buffer[] = [];
  private size = 0;

  add(chunk: Buffer): void {
    const room = OUTPUT_CAP_BYTES - this.size;
    if (room <= 0) return;
    const part = chunk.length > room ? chunk.subarray(0, room) : chunk;
    this.chunks.push(part);
    this.size += part.length;
  }

  text(): string {
    return Buffer.concat(this.chunks).toString("utf8");
  }
}

interface Exit {
  exitCode: number | null;
  signal: string | null;
  spawnError?: string;
}

function buildEnv(options: ExecOptions): NodeJS.ProcessEnv {
  const extra = options.env ?? {};
  if (options.inheritEnv === false) return { PATH: process.env["PATH"], ...extra };
  return { ...process.env, ...extra };
}

function startChild(options: ExecOptions): ChildProcess {
  return spawn(options.command, options.args, {
    cwd: options.cwd,
    env: buildEnv(options),
    detached: true,
    shell: false,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function killGroup(child: ChildProcess): void {
  if (child.pid === undefined) return;
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    child.kill("SIGKILL");
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function runCommand(options: ExecOptions): Promise<ExecResult> {
  return new Promise((resolve) => {
    const started = Date.now();
    const stdout = new CappedOutput();
    const stderr = new CappedOutput();
    let timedOut = false;
    let settled = false;
    let timer: NodeJS.Timeout | undefined;

    const settle = (exit: Exit): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        ...exit,
        stdout: stdout.text(),
        stderr: stderr.text(),
        timedOut,
        durationMs: Date.now() - started,
      });
    };

    let child: ChildProcess;
    try {
      child = startChild(options);
    } catch (error) {
      settle({ exitCode: null, signal: null, spawnError: messageOf(error) });
      return;
    }
    child.stdout?.on("data", (chunk: Buffer) => stdout.add(chunk));
    child.stderr?.on("data", (chunk: Buffer) => stderr.add(chunk));
    child.on("error", (error) => settle({ exitCode: null, signal: null, spawnError: error.message }));
    child.on("close", (exitCode, signal) => settle({ exitCode, signal }));
    timer = setTimeout(() => {
      timedOut = true;
      killGroup(child);
    }, options.timeoutMs);
  });
}
