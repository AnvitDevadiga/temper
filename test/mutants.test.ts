import { describe, expect, it } from "vitest";
import { applyMutant, parseReport, rankSurvivors, scoreOf, survivors } from "../src/mutants.js";
import type { Mutant, MutantStatus } from "../src/types.js";

const SOURCE = "export function add(a, b) {\n  return a + b;\n}\n";

interface RawMutant {
  id?: unknown;
  mutatorName?: unknown;
  replacement?: unknown;
  status?: unknown;
  location?: unknown;
}

function loc(sl: number, sc: number, el: number, ec: number) {
  return { start: { line: sl, column: sc }, end: { line: el, column: ec } };
}

function raw(overrides: RawMutant = {}): RawMutant {
  return {
    id: "1",
    mutatorName: "ArithmeticOperator",
    replacement: "a - b",
    status: "Survived",
    location: loc(2, 10, 2, 15),
    ...overrides,
  };
}

function report(mutants: unknown, source: unknown = SOURCE, path = "src/add.ts") {
  return { files: { [path]: { source, mutants } } };
}

function mutant(overrides: Partial<Mutant> = {}): Mutant {
  return {
    id: "m",
    file: "src/a.ts",
    mutator: "ArithmeticOperator",
    replacement: "",
    start: { line: 1, column: 1 },
    end: { line: 1, column: 1 },
    status: "Survived",
    original: "",
    ...overrides,
  };
}

describe("parseReport", () => {
  it("maps a normal report", () => {
    const mutants = parseReport(report([raw(), raw({ id: "2", status: "Killed", replacement: "a * b" })]));
    expect(mutants).toEqual([
      {
        id: "1",
        file: "src/add.ts",
        mutator: "ArithmeticOperator",
        replacement: "a - b",
        start: { line: 2, column: 10 },
        end: { line: 2, column: 15 },
        status: "Survived",
        original: "a + b",
      },
      expect.objectContaining({ id: "2", status: "Killed", replacement: "a * b", original: "a + b" }),
    ]);
  });

  it("reads mutants across several files and normalizes backslashes", () => {
    const parsed = parseReport({
      files: {
        "src\\win\\a.ts": { source: "x", mutants: [raw({ location: loc(1, 1, 1, 2) })] },
        "src/b.ts": { source: "yy", mutants: [raw({ id: "9", location: loc(1, 1, 1, 3) })] },
      },
    });
    expect(parsed.map((m) => [m.file, m.original])).toEqual([
      ["src/win/a.ts", "x"],
      ["src/b.ts", "yy"],
    ]);
  });

  it("extracts the original text of a multi-line mutant", () => {
    const [m] = parseReport(report([raw({ mutatorName: "BlockStatement", replacement: "{}", location: loc(1, 27, 3, 2) })]));
    expect(m?.original).toBe("{\n  return a + b;\n}");
  });

  it("treats a missing replacement as the empty string", () => {
    const [m] = parseReport(report([raw({ replacement: undefined })]));
    expect(m?.replacement).toBe("");
  });

  it("accepts an end column just past the last character of a line", () => {
    const [m] = parseReport(report([raw({ location: loc(2, 3, 2, 16) })]));
    expect(m?.original).toBe("return a + b;");
  });

  it("returns an empty list for a report without files", () => {
    expect(parseReport({ files: {} })).toEqual([]);
  });

  it.each([
    ["null", null, /report must be an object/],
    ["an array", [], /report must be an object/],
    ["a string", "x", /report must be an object/],
    ["missing files", {}, /"files" object/],
    ["files as array", { files: [] }, /"files" object/],
    ["file entry not an object", { files: { "a.ts": 5 } }, /file a\.ts must be an object/],
    ["missing source", { files: { "a.ts": { mutants: [] } } }, /file a\.ts must have a string "source"/],
    ["non-string source", report([], 4), /string "source"/],
    ["missing mutants", { files: { "a.ts": { source: "" } } }, /file a\.ts must have a "mutants" array/],
    ["mutants not an array", report({}), /"mutants" array/],
    ["mutant not an object", report([null]), /mutant in src\/add\.ts must be an object/],
    ["missing id", report([raw({ id: undefined })]), /id must be a string/],
    ["numeric id", report([raw({ id: 5 })]), /id must be a string/],
    ["missing mutatorName", report([raw({ mutatorName: undefined })]), /mutatorName must be a string/],
    ["non-string replacement", report([raw({ replacement: 3 })]), /replacement must be a string/],
    ["missing location", report([raw({ location: undefined })]), /location must be an object/],
    ["missing start", report([raw({ location: { end: { line: 1, column: 1 } } })]), /location\.start must be an object/],
    ["missing end", report([raw({ location: { start: { line: 1, column: 1 } } })]), /location\.end must be an object/],
    ["zero line", report([raw({ location: loc(0, 1, 1, 1) })]), /positive integer/],
    ["zero column", report([raw({ location: loc(1, 0, 1, 1) })]), /positive integer/],
    ["fractional column", report([raw({ location: loc(1, 1.5, 1, 2) })]), /positive integer/],
    [
      "string line",
      report([raw({ location: { start: { line: "1", column: 1 }, end: { line: 1, column: 2 } } })]),
      /positive integer/,
    ],
    ["unknown status", report([raw({ status: "Weird" })]), /unknown status "Weird"/],
    ["missing status", report([raw({ status: undefined })]), /unknown status/],
    ["line past the source", report([raw({ location: loc(9, 1, 9, 2) })]), /outside the source/],
    ["column past the line", report([raw({ location: loc(1, 1, 1, 99) })]), /outside the source/],
    ["end before start", report([raw({ location: loc(2, 10, 2, 5) })]), /ends before it starts/],
  ])("throws for %s", (_name, input, message) => {
    expect(() => parseReport(input)).toThrow(message);
  });
});

describe("scoreOf", () => {
  function withStatuses(statuses: MutantStatus[]): Mutant[] {
    return statuses.map((status, i) => mutant({ id: String(i), status }));
  }

  it("computes the score from valid mutants only", () => {
    const score = scoreOf(
      withStatuses([
        "Killed",
        "Killed",
        "Timeout",
        "Survived",
        "NoCoverage",
        "CompileError",
        "RuntimeError",
        "Ignored",
        "Pending",
      ]),
    );
    expect(score).toEqual({ killed: 2, timeout: 1, survived: 1, noCoverage: 1, valid: 5, score: 60 });
  });

  it("rounds to two decimals", () => {
    expect(scoreOf(withStatuses(["Killed", "Survived", "Survived"])).score).toBe(33.33);
    expect(scoreOf(withStatuses(["Killed", "Killed", "Survived"])).score).toBe(66.67);
  });

  it("scores 100 when everything is caught", () => {
    expect(scoreOf(withStatuses(["Killed", "Timeout"])).score).toBe(100);
  });

  it("scores 0 when there are no valid mutants", () => {
    expect(scoreOf([])).toEqual({ killed: 0, timeout: 0, survived: 0, noCoverage: 0, valid: 0, score: 0 });
    expect(scoreOf(withStatuses(["CompileError", "Ignored", "Pending"])).score).toBe(0);
  });
});

describe("survivors", () => {
  it("keeps Survived and NoCoverage in input order", () => {
    const input = [
      mutant({ id: "a", status: "NoCoverage" }),
      mutant({ id: "b", status: "Killed" }),
      mutant({ id: "c", status: "Survived" }),
      mutant({ id: "d", status: "Timeout" }),
    ];
    expect(survivors(input).map((m) => m.id)).toEqual(["a", "c"]);
  });
});

describe("rankSurvivors", () => {
  const ids = (list: Mutant[]) => list.map((m) => m.id);

  it("orders by mutator weight", () => {
    const input = [
      mutant({ id: "string", mutator: "StringLiteral" }),
      mutant({ id: "other", mutator: "SomethingNew" }),
      mutant({ id: "block", mutator: "BlockStatement" }),
      mutant({ id: "call", mutator: "CallExpression" }),
      mutant({ id: "array", mutator: "ArrayDeclaration" }),
      mutant({ id: "object", mutator: "ObjectLiteral" }),
      mutant({ id: "regex", mutator: "Regex" }),
      mutant({ id: "cond", mutator: "ConditionalExpression" }),
    ];
    expect(ids(rankSurvivors(input))).toEqual(["cond", "regex", "array", "call", "object", "block", "other", "string"]);
  });

  it("gives every weight 1 mutator the same rank", () => {
    const names = [
      "ConditionalExpression",
      "EqualityOperator",
      "LogicalOperator",
      "ArithmeticOperator",
      "UnaryOperator",
      "UpdateOperator",
      "AssignmentOperator",
      "BooleanLiteral",
      "OptionalChaining",
      "MethodExpression",
      "Regex",
    ];
    const ranked = rankSurvivors(names.map((mutator, i) => mutant({ id: `m${i}`, mutator, start: { line: 1, column: 1 + i } })));
    expect(ids(ranked)).toEqual(names.map((_, i) => `m${i}`));
  });

  it("puts Survived before NoCoverage within a weight", () => {
    const input = [
      mutant({ id: "nc", status: "NoCoverage", start: { line: 1, column: 1 } }),
      mutant({ id: "sv", status: "Survived", start: { line: 9, column: 1 } }),
    ];
    expect(ids(rankSurvivors(input))).toEqual(["sv", "nc"]);
  });

  it("breaks ties by file, line, column, then id", () => {
    const input = [
      mutant({ id: "b", file: "b.ts" }),
      mutant({ id: "z", file: "a.ts", start: { line: 2, column: 1 } }),
      mutant({ id: "y", file: "a.ts", start: { line: 1, column: 5 } }),
      mutant({ id: "x2", file: "a.ts", start: { line: 1, column: 1 } }),
      mutant({ id: "x1", file: "a.ts", start: { line: 1, column: 1 } }),
    ];
    expect(ids(rankSurvivors(input))).toEqual(["x1", "x2", "y", "z", "b"]);
  });

  it("returns a new array without the killed mutants and leaves the input alone", () => {
    const input = [mutant({ id: "k", status: "Killed" }), mutant({ id: "s2", file: "b.ts" }), mutant({ id: "s1", file: "a.ts" })];
    const ranked = rankSurvivors(input);
    expect(ids(ranked)).toEqual(["s1", "s2"]);
    expect(ids(input)).toEqual(["k", "s2", "s1"]);
  });

  it("compares ids as strings, not numbers", () => {
    const input = [mutant({ id: "10" }), mutant({ id: "9" })];
    expect(ids(rankSurvivors(input))).toEqual(["10", "9"]);
  });
});

describe("applyMutant", () => {
  const [parsed] = parseReport(report([raw()]));
  const base = parsed as Mutant;

  it("replaces the span on one line", () => {
    expect(applyMutant(SOURCE, base)).toBe("export function add(a, b) {\n  return a - b;\n}\n");
  });

  it("replaces a multi-line span", () => {
    const [block] = parseReport(report([raw({ replacement: "{}", location: loc(1, 27, 3, 2) })]));
    expect(applyMutant(SOURCE, block as Mutant)).toBe("export function add(a, b) {}\n");
  });

  it("supports deleting text and inserting at an empty span", () => {
    expect(applyMutant("abc", mutant({ start: { line: 1, column: 2 }, end: { line: 1, column: 3 }, original: "b" }))).toBe("ac");
    expect(applyMutant("abc", mutant({ start: { line: 1, column: 2 }, end: { line: 1, column: 2 }, replacement: "X" }))).toBe(
      "aXbc",
    );
  });

  it("keeps a carriage return as part of the line", () => {
    const source = "a\r\nb\r\n";
    const m = mutant({ start: { line: 1, column: 1 }, end: { line: 1, column: 3 }, original: "a\r", replacement: "Z" });
    expect(applyMutant(source, m)).toBe("Z\nb\r\n");
    const second = mutant({ start: { line: 2, column: 1 }, end: { line: 2, column: 2 }, original: "b", replacement: "c" });
    expect(applyMutant(source, second)).toBe("a\r\nc\r\n");
  });

  it("throws when the span is outside the source", () => {
    expect(() => applyMutant("abc", mutant({ start: { line: 5, column: 1 }, end: { line: 5, column: 2 } }))).toThrow(
      /outside the source/,
    );
    expect(() => applyMutant("abc", mutant({ start: { line: 1, column: 1 }, end: { line: 1, column: 9 } }))).toThrow(
      /outside the source/,
    );
  });

  it("throws when the text in the span is not the original", () => {
    expect(() => applyMutant(SOURCE.replace("a + b", "a * b"), base)).toThrow(/stale/);
  });
});
