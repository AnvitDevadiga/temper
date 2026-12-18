import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, writeSync } from "node:fs";
import { dirname } from "node:path";

const ROLE_WIDTH = 8;

function flatten(message: string): string {
  return message.replace(/[\r\n]/g, " ");
}

export class RunLog {
  private readonly filePath: string;
  private readonly now: () => Date;

  constructor(filePath: string, now: () => Date = () => new Date()) {
    this.filePath = filePath;
    this.now = now;
  }

  line(role: string, message: string): void {
    const text = `${this.now().toISOString()} ${role.padEnd(ROLE_WIDTH)} ${flatten(message)}\n`;
    mkdirSync(dirname(this.filePath), { recursive: true });
    const fd = openSync(this.filePath, "a");
    try {
      writeSync(fd, text);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  }
}

export function readLog(filePath: string): string[] {
  if (!existsSync(filePath)) return [];
  return readFileSync(filePath, "utf8")
    .split("\n")
    .filter((line) => line !== "");
}
