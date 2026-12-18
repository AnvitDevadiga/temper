import type { Verdict, VerdictFields } from "./types.js";

// Only src/referee.ts may call this function; test/architecture.test.ts enforces it.
export function issueVerdict(fields: VerdictFields): Verdict {
  const copy: VerdictFields = {
    ...fields,
    killedBy: [...fields.killedBy],
    onOriginal: fields.onOriginal === null ? null : { ...fields.onOriginal },
    onMutant: fields.onMutant === null ? null : { ...fields.onMutant },
  };
  return Object.freeze(copy) as unknown as Verdict;
}
