import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { parseImport } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext } from '../../lib/import/importPlan';

let db: AnyGymDB;
beforeEach(async () => { db = new AnyGymDB(`tfa-set-note-${Math.random()}`); await db.open(); });
afterEach(async () => { await db.delete(); });

// SPEC 0 and 9.3: keep the imported history without duplicating the same workout.
// reports/codex/audit-audit-commits-20261211-5.md, finding 2.
it.fails('reimporting a workout after editing only a set note does not add another session', async () => {
  const context: LoadContext = {
    gymUnit: 'lb', olympic: 45, smith: null, machineStart: null,
    setupFor: () => { throw new Error('Stack imports need no plate setup'); },
  };
  async function importWithNote(note: string) {
    const parsed = parseImport({
      format: 'anygym-import-v1', unit: 'lb', exercises: [{
        name: 'Cable row', planExercise: 'Row', loadType: 'stack',
        sessions: [{ sets: [{ reps: 10, weight: 50, note }] }],
      }],
    });
    if (!parsed.ok) throw new Error(parsed.error);
    const plan = planImport(parsed, { picks: { 0: 'cable-row' }, kinds: {}, edits: {} }, {
      planExercises: [{ id: 'cable-row', name: 'Cable row', loadType: 'stack' }],
      contextFor: () => context, existing: await importedHashes(db),
    });
    expect(plan.open).toHaveLength(0);
    return writeImport(plan.sessions, 'gym', plan.fills, db);
  }
  expect((await importWithNote('Slow')).sessionIds).toHaveLength(1);
  expect((await importWithNote('Controlled')).sessionIds).toHaveLength(0);
  expect(await db.sessions.count()).toBe(1);
  expect((await db.sets.toArray()).map((set) => set.note)).toEqual(['Slow']);
});
