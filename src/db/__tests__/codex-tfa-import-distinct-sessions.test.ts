import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { contentHash, parseImport } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext, type ReviewChoices } from '../../lib/import/importPlan';

// SPEC 0 and 9.3: preserve each reviewed source session in order, without duplicating a repeat import.
// reports/codex/audit-audit-theme-data-honesty-20261203.md, finding 1 (fixed: the hash now includes the
// file entry, its name and the session note; TF1-import).
it('saves distinct reviewed row sessions and deduplicates the same file on reimport', async () => {
  const db = new AnyGymDB('codex-tfa-distinct-import-sessions');
  try {
    const parsed = parseImport({
      format: 'anygym-import-v1', unit: 'lb',
      exercises: [
        { name: 'Cable row', planExercise: 'Row', loadType: 'stack', sessions: [{ note: 'Close grip', sets: [{ reps: 10, weight: 50 }] }] },
        { name: 'Machine row', planExercise: 'Row', loadType: 'stack', sessions: [{ note: 'Wide grip', sets: [{ reps: 10, weight: 50 }] }] },
      ],
    });
    if (!parsed.ok) throw new Error(parsed.error);
    const choices: ReviewChoices = { picks: { 0: 'cable-row', 1: 'machine-row' }, kinds: {}, edits: {} };
    const context: LoadContext = {
      gymUnit: 'lb', olympic: 45, smith: null, machineStart: null,
      setupFor: () => { throw new Error('Stack imports do not need a plate setup'); },
    };
    const plan = (existing: Set<string>) => planImport(parsed, choices, {
      planExercises: [
        { id: 'cable-row', name: 'Cable Row', loadType: 'stack' },
        { id: 'machine-row', name: 'Machine Row', loadType: 'stack' },
      ],
      contextFor: () => context, existing,
    });
    const first = plan(new Set());
    expect(first.open).toHaveLength(0);
    expect(first.sessions.map((s) => s.exerciseId)).toEqual(['cable-row', 'machine-row']);
    const written = await writeImport(first.sessions, 'gym', first.fills, db);
    expect(written.sessionIds).toHaveLength(2);
    // importSeq is not an index (schema.ts): sort in the test instead of orderBy, which threw a SchemaError.
    expect((await db.sessions.toArray()).sort((a, b) => (a.importSeq ?? 0) - (b.importSeq ?? 0)).map((s) => [s.exerciseIds, s.note])).toEqual([
      [['cable-row'], 'Close grip'], [['machine-row'], 'Wide grip'],
    ]);
    expect((await db.sets.toArray()).map((s) => [s.exerciseId, s.reps, s.load?.total, s.load?.unit])).toEqual([
      ['cable-row', 10, 50, 'lb'], ['machine-row', 10, 50, 'lb'],
    ]);
    const again = plan(await importedHashes(db));
    expect(again.already).toBe(2);
    expect((await writeImport(again.sessions, 'gym', again.fills, db)).sessionIds).toHaveLength(0);
    expect(await db.sessions.count()).toBe(2);
    expect(await db.sets.count()).toBe(2);
  } finally {
    await db.delete();
  }
});

// Hashes saved by imports made before the fix (plan exercise, index, load type, unit, sets only) still
// mark a repeat import of the old file: the first colliding session counts as already imported, and the
// one the old import dropped as a duplicate is saved now.
it('recognizes a hash saved by an older import once and saves the session it had dropped', async () => {
  const db = new AnyGymDB('codex-tfa-distinct-import-legacy');
  try {
    const parsed = parseImport({
      format: 'anygym-import-v1', unit: 'lb',
      exercises: [
        { name: 'Cable row', planExercise: 'Row', loadType: 'stack', sessions: [{ note: 'Close grip', sets: [{ reps: 10, weight: 50 }] }] },
        { name: 'Machine row', planExercise: 'Row', loadType: 'stack', sessions: [{ note: 'Wide grip', sets: [{ reps: 10, weight: 50 }] }] },
      ],
    });
    if (!parsed.ok) throw new Error(parsed.error);
    const old = parsed.sessions[0]!;
    const oldHash = contentHash({ p: old.planExercise, i: old.sessionIndex, t: old.loadType, u: parsed.unit, s: old.sets });
    await db.sessions.add({ id: 'old', gymId: 'gym', startedAt: 1, imported: true, importSeq: 1, importHash: oldHash, exerciseIds: ['cable-row'] });
    const choices: ReviewChoices = { picks: { 0: 'cable-row', 1: 'machine-row' }, kinds: {}, edits: {} };
    const context: LoadContext = { gymUnit: 'lb', olympic: 45, smith: null, machineStart: null, setupFor: () => { throw new Error('not needed'); } };
    const plan = async () => planImport(parsed, choices, {
      planExercises: [{ id: 'cable-row', name: 'Cable Row', loadType: 'stack' }, { id: 'machine-row', name: 'Machine Row', loadType: 'stack' }],
      contextFor: () => context, existing: await importedHashes(db),
    });
    const first = await plan();
    expect(first.already).toBe(1);
    expect((await writeImport(first.sessions, 'gym', first.fills, db)).sessionIds).toHaveLength(1);
    expect((await db.sets.toArray()).map((s) => s.exerciseId)).toEqual(['machine-row']);
    const again = await plan();
    expect(again.already).toBe(2);
    expect((await writeImport(again.sessions, 'gym', again.fills, db)).sessionIds).toHaveLength(0);
    expect(await db.sessions.count()).toBe(2);
  } finally {
    await db.delete();
  }
});
