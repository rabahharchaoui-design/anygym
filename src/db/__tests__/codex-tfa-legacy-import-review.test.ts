import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { parseImport } from '../../lib/import/anygymImportV1';
import { planImport, SKIP, type LoadContext } from '../../lib/import/importPlan';

let db: AnyGymDB;
beforeEach(async () => { db = new AnyGymDB(`tfa-legacy-review-${crypto.randomUUID()}`); await db.open(); });
afterEach(async () => { await db.delete(); });

const context: LoadContext = {
  gymUnit: 'lb', olympic: 45, smith: null, machineStart: null,
  setupFor: () => { throw new Error('Stack imports need no plate setup'); },
};
const planExercises = [
  { id: 'cable-row', name: 'Cable row', loadType: 'stack' as const },
  { id: 'machine-row', name: 'Machine row', loadType: 'stack' as const },
];
function file(entries: { name: string; note?: string }[]) {
  const parsed = parseImport({
    format: 'anygym-import-v1', unit: 'lb', exercises: entries.map(({ name, note }) => ({
      name, planExercise: 'Row', loadType: 'stack',
      sessions: [{ sets: [{ reps: 10, weight: 50, ...(note ? { note } : {}) }] }],
    })),
  });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed;
}

// SPEC 0 and 9.3: preserve imported history without duplicating a workout.
// reports/codex/audit-audit-commits-20261213-8.md, finding 1.
it.fails('does not duplicate an older import when a set note changes', async () => {
  const old = file([{ name: 'Cable row', note: 'Slow' }]);
  const changed = file([{ name: 'Cable row', note: 'Controlled' }]);
  const choices = { picks: { 0: 'cable-row' }, kinds: {}, edits: {} };
  const initial = planImport(old, choices, { planExercises, contextFor: () => context, existing: new Set() });
  const oldHash = old.sessions[0]!.priorHash!;
  expect(oldHash).toBeTruthy();
  expect([changed.sessions[0]!.hash, changed.sessions[0]!.priorHash, changed.sessions[0]!.legacyHash]).not.toContain(oldHash);
  await writeImport([{ ...initial.sessions[0]!, hash: oldHash }], 'gym', initial.fills, db);
  const before = { sessions: await db.sessions.toArray(), sets: await db.sets.toArray() };
  const repeat = planImport(changed, choices, { planExercises, contextFor: () => context, existing: await importedHashes(db) });
  await writeImport(repeat.sessions, 'gym', repeat.fills, db);
  expect(await db.sessions.count()).toBe(1);
  expect({ sessions: await db.sessions.toArray(), sets: await db.sets.toArray() }).toEqual(before);
});

// SPEC 0 and 9.3: do not guess which workout an ambiguous old import represents.
// reports/codex/audit-audit-commits-20261213-8.md, finding 2.
it.fails('holds the remaining candidate when a skipped exercise shares its legacy hash', () => {
  const parsed = file([{ name: 'Cable row' }, { name: 'Machine row' }]);
  const [cable, machine] = parsed.sessions;
  expect(cable!.legacyHash).toBe(machine!.legacyHash);
  const plan = planImport(parsed, { picks: { 0: SKIP, 1: 'machine-row' }, kinds: {}, edits: {} }, {
    planExercises, contextFor: () => context, existing: new Set([cable!.legacyHash]),
  });
  const candidate = plan.exercises[1]!.sessions[0]!;
  expect(candidate.already).toBe(false);
  expect(candidate.held).toBe(true);
  expect(plan.sessions).toHaveLength(0);
});
