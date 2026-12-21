#!/usr/bin/env python3
"""Print a markdown table of the Tirion sessions recorded for one workspace.

Tirion keeps its own record of every session in its home folder. This script only reads
those files. It does not change them and it does not print prompts or answers.

Usage:
  python3 docs/extract-tirion-sessions.py <sessions-dir> <task-files-dir>

The sessions folder looks like ~/.tirion/workspaces/<workspace>/state/sessions.
"""
import datetime
import glob
import json
import os
import sys

WRITE_TOOLS = ("write_file", "apply_patch")


def normalize(text):
    return " ".join(text.split())


def read_events(session_dir):
    with open(os.path.join(session_dir, "events.jsonl"), encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def area_of(path):
    marker = "/temper/"
    if marker in path:
        path = path.split(marker, 1)[1]
    if path.startswith("src/"):
        return "src"
    if path.startswith("test/"):
        return "test"
    return "other"


def count_lines(text):
    return text.count("\n") + 1 if text else 0


def lines_sent(events):
    """Count the lines Tirion put into its own write_file and apply_patch calls."""
    sent = {"src": 0, "test": 0, "other": 0}
    calls = 0
    for event in events:
        if event["kind"] != "tool_call":
            continue
        payload = event["payload"]
        if payload.get("tool") not in WRITE_TOOLS:
            continue
        arguments = payload.get("arguments")
        if isinstance(arguments, str):
            arguments = json.loads(arguments)
        calls += 1
        if payload["tool"] == "write_file":
            sent[area_of(arguments.get("path", ""))] += count_lines(arguments.get("content", ""))
        else:
            for operation in arguments.get("operations", []):
                text = operation.get("replace") or operation.get("content") or ""
                sent[area_of(operation.get("path", ""))] += count_lines(text)
    return sent, calls


def common_prefix_length(left, right):
    return len(os.path.commonprefix([left, right]))


def best_task(first_task, tasks):
    scored = sorted(((common_prefix_length(first_task, text), name) for name, text in tasks.items()), reverse=True)
    best_length, best_name = scored[0]
    if best_length < 300:
        return "(task text not kept)"
    return best_name


def load_tasks(task_dir):
    names = [name for name in sorted(os.listdir(task_dir)) if name.endswith((".txt", ".md"))]
    tasks = {}
    for name in names:
        with open(os.path.join(task_dir, name), encoding="utf-8") as handle:
            tasks[name] = normalize(handle.read())
    return tasks


def describe(session_dir, tasks):
    with open(os.path.join(session_dir, "metadata.json"), encoding="utf-8") as handle:
        meta = json.load(handle)
    events = read_events(session_dir)
    sent, write_calls = lines_sent(events)
    cost = meta.get("cost") or {}
    started = datetime.datetime.fromtimestamp(meta["started_at_ms"] / 1000, datetime.timezone.utc)
    ended_ms = meta.get("ended_at_ms") or meta["last_activity_at_ms"]
    seconds = round((ended_ms - meta["started_at_ms"]) / 1000)
    return {
        "started": started,
        "id": os.path.basename(session_dir),
        "model": meta["model"].replace("claude-", ""),
        "mode": meta["mode"],
        "status": meta["status"],
        "seconds": seconds,
        "tokens_in": cost.get("input_tokens") or 0,
        "tokens_out": cost.get("output_tokens") or 0,
        "write_calls": write_calls,
        "sent": sent,
        "task": best_task(normalize(meta.get("first_user_task") or ""), tasks),
    }


def main(argv):
    if len(argv) != 3:
        print(__doc__)
        return 2
    tasks = load_tasks(argv[2])
    rows = sorted((describe(path, tasks) for path in glob.glob(os.path.join(argv[1], "sess_*"))), key=lambda row: row["started"])
    print("| Session | Start (UTC) | Model | Mode | Result | Run time | Tokens in / out | Write calls | Lines sent to src / test | Task file |")
    print("|---|---|---|---|---|---|---|---|---|---|")
    for row in rows:
        print(
            f"| `{row['id']}` | {row['started']:%Y-%m-%d %H:%M} | {row['model']} | {row['mode']} | {row['status']} | "
            f"{row['seconds']} s | {row['tokens_in']:,} / {row['tokens_out']:,} | {row['write_calls']} | "
            f"{row['sent']['src']:,} / {row['sent']['test']:,} | `{row['task']}` |"
        )
    totals = {key: sum(row["sent"][key] for row in rows) for key in ("src", "test")}
    models = {}
    for row in rows:
        models[row["model"]] = models.get(row["model"], 0) + 1
    print()
    print(f"Sessions: {len(rows)}. By model: " + ", ".join(f"{name} {count}" for name, count in sorted(models.items())) + ".")
    print(f"Lines sent in write calls: {totals['src']:,} to src, {totals['test']:,} to test.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
