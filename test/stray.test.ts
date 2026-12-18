import { execFileSync } from "node:child_process";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { revertStray } from "../src/stray.js";

const ALLOWED = "test";
let repo: string;

function git(args: string[]): void {
  execFileSync("git", args, { cwd: repo, stdio: "ignore" });
}

async function write(path: string, text: string): Promise<void> {
  await mkdir(join(repo, path, ".."), { recursive: true });
  await writeFile(join(repo, path), text);
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(join(repo, path));
    return true;
  } catch {
    return false;
  }
}

beforeEach(async () => {
  repo = await mkdtemp(join(tmpdir(), "temper-stray-"));
  git(["init", "-q"]);
  git(["config", "user.email", "tester@example.com"]);
  git(["config", "user.name", "tester"]);
  git(["config", "commit.gpgsign", "false"]);
  await write("src/a.ts", "a1\n");
  await write("src/b.ts", "b1\n");
  await write("src/old.ts", "old\n");
  await write("src/gone.ts", "gone\n");
  await write("test/keep.test.ts", "keep\n");
  git(["add", "."]);
  git(["commit", "-q", "-m", "init"]);
});

afterEach(async () => {
  await rm(repo, { recursive: true, force: true });
});

describe("revertStray", () => {
  it("removes an untracked file outside the allowed directory", async () => {
    await write("src/new.ts", "new\n");
    expect(await revertStray(repo, ALLOWED)).toEqual(["src/new.ts"]);
    expect(await exists("src/new.ts")).toBe(false);
  });

  it("restores a modified tracked file", async () => {
    await write("src/a.ts", "changed\n");
    expect(await revertStray(repo, ALLOWED)).toEqual(["src/a.ts"]);
    expect(await readFile(join(repo, "src/a.ts"), "utf8")).toBe("a1\n");
  });

  it("restores a deleted tracked file", async () => {
    await rm(join(repo, "src/gone.ts"));
    expect(await revertStray(repo, ALLOWED)).toEqual(["src/gone.ts"]);
    expect(await readFile(join(repo, "src/gone.ts"), "utf8")).toBe("gone\n");
  });

  it("restores a staged change to HEAD in the index and the work tree", async () => {
    await write("src/b.ts", "staged\n");
    git(["add", "src/b.ts"]);
    expect(await revertStray(repo, ALLOWED)).toEqual(["src/b.ts"]);
    expect(await readFile(join(repo, "src/b.ts"), "utf8")).toBe("b1\n");
    expect(execFileSync("git", ["status", "--porcelain"], { cwd: repo }).toString()).toBe("");
  });

  it("reverts both sides of a rename", async () => {
    git(["mv", "src/old.ts", "src/renamed.ts"]);
    expect(await revertStray(repo, ALLOWED)).toEqual(["src/old.ts", "src/renamed.ts"]);
    expect(await readFile(join(repo, "src/old.ts"), "utf8")).toBe("old\n");
    expect(await exists("src/renamed.ts")).toBe(false);
  });

  it("leaves files inside the allowed directory untouched", async () => {
    await write("test/new.test.ts", "new\n");
    await write("test/keep.test.ts", "changed\n");
    expect(await revertStray(repo, ALLOWED)).toEqual([]);
    expect(await readFile(join(repo, "test/new.test.ts"), "utf8")).toBe("new\n");
    expect(await readFile(join(repo, "test/keep.test.ts"), "utf8")).toBe("changed\n");
  });

  it("removes a nested untracked directory", async () => {
    await write("src/deep/er/x.ts", "x\n");
    expect(await revertStray(repo, ALLOWED)).toEqual(["src/deep/er/x.ts"]);
    expect(await exists("src/deep")).toBe(false);
  });

  it("throws for a directory that is not a git work tree", async () => {
    const plain = await mkdtemp(join(tmpdir(), "temper-plain-"));
    try {
      await expect(revertStray(plain, ALLOWED)).rejects.toThrow("is not a git work tree");
    } finally {
      await rm(plain, { recursive: true, force: true });
    }
  });
});
