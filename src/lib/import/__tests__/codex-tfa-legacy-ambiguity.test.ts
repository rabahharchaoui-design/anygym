import { expect, it } from 'vitest';
import { parseImport } from '../anygymImportV1';
import { emptyChoices, planImport, type LoadContext } from '../importPlan';

// SPEC 0 and 9.3: retain the reviewed history without guessing which session was imported.
// reports/codex/audit-audit-commits-20261211-3.md, finding 1.
it.fails('holds a colliding legacy re-import for review instead of assigning the old hash to the new first entry', () => {
  const entry = (name: string) => ({
    name, planExercise: 'Row', loadType: 'stack',
    sessions: [{ sets: [{ reps: 10, weight: 50 }] }],
  });
  const parse = (names: string[]) => {
    const result = parseImport({ format: 'anygym-import-v1', unit: 'lb', exercises: names.map(entry) });
    if (!result.ok) throw new Error(result.error);
    return result;
  };
  const old = parse(['Cable row']);
  const updated = parse(['Machine row', 'Cable row']);
  expect(updated.sessions[0]!.legacyHash).toBe(old.sessions[0]!.legacyHash);
  expect(updated.sessions[1]!.legacyHash).toBe(old.sessions[0]!.legacyHash);
  expect(updated.sessions[1]!.hash).toBe(old.sessions[0]!.hash);
  const context: LoadContext = {
    gymUnit: 'lb', olympic: 45, smith: null, machineStart: null,
    setupFor: () => { throw new Error('Stack imports do not need plate setup'); },
  };
  const plan = planImport(updated, emptyChoices(), {
    planExercises: [
      { id: 'machine-row', name: 'Machine row', loadType: 'stack' },
      { id: 'cable-row', name: 'Cable row', loadType: 'stack' },
    ],
    contextFor: () => context,
    existing: new Set([old.sessions[0]!.legacyHash]),
  });

  // Until the user resolves the ambiguity, neither candidate can safely be written or marked old.
  expect(plan.sessions.map((session) => session.exerciseId)).toEqual([]);
  expect(plan.exercises.flatMap((exercise) => exercise.sessions).filter((session) => session.already)).toEqual([]);
});
