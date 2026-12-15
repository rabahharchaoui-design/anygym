// Open bugs Dec 14 and Dec 15 (SPEC 9.3, saved data is sacred): a workout imported before is recognised
// whichever of the four hash formats its stored row carries (pre Dec 11 legacy, the Dec 11 intermediate,
// TF1-import's with set notes, today's), whatever was edited in the file since. The matrix: stored format
// x edit made to the file, with the number of sessions the re-import writes. No stored row ever changes.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { parseImport, type ImportedSession } from '../../lib/import/anygymImportV1';
import { planImport, SKIP, type LoadContext } from '../../lib/import/importPlan';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`import-hash-formats-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const context: LoadContext = { gymUnit: 'lb', olympic: 45, smith: null, machineStart: null, setupFor: () => { throw new Error('Stack loads need no setup'); } };
const planExercises = [
  { id: 'cable-row', name: 'Cable row', loadType: 'stack' as const },
  { id: 'machine-row', name: 'Machine row', loadType: 'stack' as const },
  { id: 'leg-press', name: 'Leg press', loadType: 'stack' as const },
];

type Entry = { name: string; note?: string; setNote?: string; reps: number; weight: number };
const CABLE: Entry = { name: 'Cable row', note: 'Slow', setNote: 'Grip wide', reps: 10, weight: 50 };
const MACHINE: Entry = { name: 'Machine row', reps: 8, weight: 60 };
const LEG: Entry = { name: 'Leg press', reps: 12, weight: 200 };

function file(entries: Entry[]) {
  const parsed = parseImport({
    format: 'anygym-import-v1',
    unit: 'lb',
    exercises: entries.map((e) => ({ name: e.name, loadType: 'stack', sessions: [{ ...(e.note ? { note: e.note } : {}), sets: [{ reps: e.reps, weight: e.weight, ...(e.setNote ? { note: e.setNote } : {}) }] }] })),
  });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed;
}

const FORMATS: Record<string, (s: ImportedSession) => string> = {
  'pre Dec 11 legacy': (s) => s.legacyHash,
  'Dec 11 intermediate': (s) => s.intermediateHash,
  'TF1-import (set notes)': (s) => s.priorHash ?? s.hash,
  current: (s) => s.hash,
};

/** Each edit: the re-imported file, the review's picks by entry name, and the sessions it should write. */
const EDITS: Record<string, { entries: Entry[]; skip?: string; writes: number }> = {
  none: { entries: [CABLE, MACHINE], writes: 0 },
  'session note': { entries: [{ ...CABLE, note: 'Paused at the chest' }, MACHINE], writes: 0 },
  'set note': { entries: [{ ...CABLE, setNote: 'Grip narrow' }, MACHINE], writes: 0 },
  reorder: { entries: [MACHINE, CABLE], writes: 0 },
  'entry added in front': { entries: [LEG, CABLE, MACHINE], writes: 1 },
  'one exercise skipped': { entries: [CABLE, MACHINE], skip: 'Cable row', writes: 0 },
};

const picksFor = (entries: Entry[], skip?: string) => Object.fromEntries(entries.map((e, i) => [i, e.name === skip ? SKIP : planExercises.find((p) => p.name === e.name)!.id]));

describe('re-import matrix: stored hash format x edit', () => {
  for (const [format, hashOf] of Object.entries(FORMATS)) {
    for (const [edit, { entries, skip, writes }] of Object.entries(EDITS)) {
      it(`${format} x ${edit}: writes ${writes}`, async () => {
        // The first import, stored as that build wrote it (its hash format).
        const first = file([CABLE, MACHINE]);
        const plan1 = planImport(first, { picks: picksFor([CABLE, MACHINE]), kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: new Set() });
        expect(plan1.sessions).toHaveLength(2);
        await writeImport(plan1.sessions.map((w, i) => ({ ...w, hash: hashOf(first.sessions[i]!) })), 'gym', plan1.fills, db);
        const before = { sessions: await db.sessions.toArray(), sets: await db.sets.toArray() };

        const again = file(entries);
        const plan2 = planImport(again, { picks: picksFor(entries, skip), kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: await importedHashes(db) });
        expect(plan2.sessions.map((w) => w.exerciseId)).toEqual(writes ? ['leg-press'] : []);
        expect(plan2.held).toBe(0);
        await writeImport(plan2.sessions, 'gym', plan2.fills, db);
        expect(await db.sessions.count()).toBe(2 + writes);
        // No stored row is modified.
        for (const s of before.sessions) expect(await db.sessions.get(s.id)).toEqual(s);
        for (const x of before.sets) expect(await db.sets.get(x.id)).toEqual(x);
      });
    }
  }

  it('legacy hash shared by two entries that differ: the stored row tells which one was saved', async () => {
    // Pre Dec 11 the hash had no entry name: two entries of one plan exercise with equal sets shared it.
    const shared = (names: string[]) => {
      const parsed = parseImport({ format: 'anygym-import-v1', unit: 'lb', exercises: names.map((name) => ({ name, planExercise: 'Row', loadType: 'stack', sessions: [{ sets: [{ reps: 10, weight: 50 }] }] })) });
      if (!parsed.ok) throw new Error(parsed.error);
      return parsed;
    };
    const old = shared(['Cable row']);
    const plan1 = planImport(old, { picks: { 0: 'cable-row' }, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: new Set() });
    await writeImport([{ ...plan1.sessions[0]!, hash: old.sessions[0]!.legacyHash }], 'gym', [], db);
    const both = shared(['Cable row', 'Machine row']);
    expect(both.sessions[0]!.legacyHash).toBe(both.sessions[1]!.legacyHash);
    const plan2 = planImport(both, { picks: { 0: 'cable-row', 1: 'machine-row' }, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: await importedHashes(db) });
    expect(plan2.sessions.map((w) => w.exerciseId)).toEqual(['machine-row']);
    expect([plan2.already, plan2.held]).toEqual([1, 0]);
    // Without the stored rows (hashes only) it cannot tell: both are held, none guessed.
    const blind = planImport(both, { picks: { 0: 'cable-row', 1: 'machine-row' }, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: new Set(await importedHashes(db)) });
    expect([blind.sessions.length, blind.held]).toEqual([0, 2]);
  });

  it('two stored rows a re-import could each be, with different names: held, never guessed', async () => {
    // A stored row whose hash no format of this file gives (a note edited since), and two entries that
    // are written as the same exercise with the same sets under different names.
    const parsed = parseImport({ format: 'anygym-import-v1', unit: 'lb', exercises: ['Cable row', 'Seated cable row'].map((name) => ({ name, loadType: 'stack', sessions: [{ sets: [{ reps: 10, weight: 50 }] }] })) });
    if (!parsed.ok) throw new Error(parsed.error);
    const picks = { 0: 'cable-row', 1: 'cable-row' };
    const plan1 = planImport(parsed, { picks, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: new Set() });
    await writeImport([{ ...plan1.sessions[0]!, hash: 'feedfacefeedface' }], 'gym', [], db);
    const plan2 = planImport(parsed, { picks, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: await importedHashes(db) });
    expect([plan2.sessions.length, plan2.held]).toEqual([0, 2]);
  });
});
