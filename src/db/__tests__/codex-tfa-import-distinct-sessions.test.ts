import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { parseImport } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext, type ReviewChoices } from '../../lib/import/importPlan';

// SPEC 0 and 9.3: preserve each reviewed source session in order, without duplicating a repeat import.
// reports/codex/audit-audit-theme-data-honesty-20261203.md, finding 1.
it.fails('saves distinct reviewed row sessions and deduplicates the same file on reimport', async () => {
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
    expect((await db.sessions.orderBy('importSeq').toArray()).map((s) => [s.exerciseIds, s.note])).toEqual([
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
