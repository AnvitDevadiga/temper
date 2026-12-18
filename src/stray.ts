import { rm, rmdir } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { runCommand, type ExecResult } from "./exec.js";

const GIT_TIMEOUT_MS = 30_000;

type ChangeKind = "untracked" | "added" | "tracked";

interface Change {
  path: string;
  kind: ChangeKind;
}

function isWithin(dir: string, target: string): boolean {
  const path = relative(dir, target);
  return path !== "" && path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path);
}

function git(repoDir: string, args: string[]): Promise<ExecResult> {
  return runCommand({ command: "git", args, cwd: repoDir, timeoutMs: GIT_TIMEOUT_MS });
}

async function assertWorkTree(repoDir: string): Promise<void> {
  const result = await git(repoDir, ["rev-parse", "--is-inside-work-tree"]);
  if (result.exitCode !== 0 || result.stdout.trim() !== "true") {
    throw new Error(`${repoDir} is not a git work tree`);
  }
}

function kindOf(code: string): ChangeKind {
  if (code === "??") return "untracked";
  return /[ARC]/.test(code) ? "added" : "tracked";
}

function parseChanges(porcelain: string): Change[] {
  const entries = porcelain.split("\0").filter((entry) => entry !== "");
  const changes: Change[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as string;
    const code = entry.slice(0, 2);
    changes.push({ path: entry.slice(3), kind: kindOf(code) });
    if (/[RC]/.test(code) && entries[i + 1] !== undefined) {
      changes.push({ path: entries[++i] as string, kind: "tracked" });
    }
  }
  return changes;
}

async function listChanges(repoDir: string): Promise<Change[]> {
  const result = await git(repoDir, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
  if (result.exitCode !== 0) {
    throw new Error(`git status failed: ${result.spawnError ?? result.stderr.trim()}`);
  }
  return parseChanges(result.stdout);
}

async function pruneEmptyParents(repoDir: string, path: string): Promise<void> {
  let dir = dirname(path);
  while (dir !== "." && dir !== "") {
    try {
      await rmdir(resolve(repoDir, dir));
    } catch {
      return;
    }
    dir = dirname(dir);
  }
}

async function mustRun(repoDir: string, args: string[], label: string): Promise<void> {
  const result = await git(repoDir, args);
  if (result.exitCode !== 0) {
    throw new Error(`${label} failed: ${result.spawnError ?? result.stderr.trim()}`);
  }
}

async function revert(repoDir: string, change: Change): Promise<void> {
  if (change.kind === "untracked") {
    await rm(resolve(repoDir, change.path), { recursive: true, force: true });
    await pruneEmptyParents(repoDir, change.path);
    return;
  }
  if (change.kind === "added") {
    await mustRun(repoDir, ["rm", "--force", "--quiet", "--", change.path], `git rm ${change.path}`);
    return;
  }
  await mustRun(
    repoDir,
    ["restore", "--source=HEAD", "--staged", "--worktree", "--", change.path],
    `git restore ${change.path}`,
  );
}

export async function revertStray(repoDir: string, allowedTestDir: string): Promise<string[]> {
  await assertWorkTree(repoDir);
  const allowed = resolve(repoDir, allowedTestDir);
  const strays = (await listChanges(repoDir)).filter((change) => !isWithin(allowed, resolve(repoDir, change.path)));
  for (const change of strays) await revert(repoDir, change);
  return strays.map((change) => change.path).sort((a, b) => a.localeCompare(b));
}
