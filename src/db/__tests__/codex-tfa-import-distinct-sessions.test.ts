import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { parseImport, type ParsedImport } from '../../lib/import/anygymImportV1';
import { planImport, SKIP, type LoadContext, type ReviewChoices } from '../../lib/import/importPlan';

// SPEC 0 and 9.3: every reviewed source session is kept, and importing the same history again writes
// nothing twice. reports/codex/audit-audit-theme-data-honesty-20261203.md, finding 1, and the TF1-import
// review (/tmp/tf1-review.md): the hash is what a session is (plan exercise, name, load type, unit, sets
// and its occurrence among equal sessions), never its place in the file or its note.

type Entry = { name: string; note?: string; reps?: number };
const entry = ({ name, note, reps = 10 }: Entry) => ({ name, planExercise: 'Row', loadType: 'stack', sessions: [{ ...(note ? { note } : {}), sets: [{ reps, weight: 50 }] }] });
const file = (entries: Entry[]): ParsedImport => {
  const parsed = parseImport({ format: 'anygym-import-v1', unit: 'lb', exercises: entries.map(entry) });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed;
};
const context: LoadContext = { gymUnit: 'lb', olympic: 45, smith: null, machineStart: null, setupFor: () => { throw new Error('Stack imports need no plate setup'); } };
const planExercises = [
  { id: 'cable-row', name: 'Cable Row', loadType: 'stack' as const },
  { id: 'machine-row', name: 'Machine Row', loadType: 'stack' as const },
];
const pickFor = (name: string) => (name.startsWith('Machine') ? 'machine-row' : 'cable-row');

let db: AnyGymDB;
beforeEach(async () => { db = new AnyGymDB(`codex-tfa-distinct-import-${Math.random()}`); await db.open(); });
afterEach(async () => { await db.delete(); });

/** Plans and writes the file with every entry picked by its name (or skipped): the session ids written. */
async function importFile(parsed: ParsedImport, skip: number[] = []) {
  const picks: ReviewChoices['picks'] = {};
  for (const ex of parsed.exercises) picks[ex.index] = skip.includes(ex.index) ? SKIP : pickFor(ex.name);
  const plan = planImport(parsed, { picks, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: await importedHashes(db) });
  expect(plan.open).toHaveLength(0);
  return (await writeImport(plan.sessions, 'gym', plan.fills, db)).sessionIds;
}

/** What an import made before the TF1-import fix stored: these sessions under their old hash, each old hash once. */
async function legacyImport(parsed: ParsedImport, which: number[]) {
  const seen = new Set<string>();
  for (const i of which) {
    const s = parsed.sessions[i]!;
    if (seen.has(s.legacyHash)) continue;
    seen.add(s.legacyHash);
    await db.sessions.add({ id: `old-${i}`, gymId: 'gym', startedAt: i + 1, imported: true, importSeq: i + 1, importHash: s.legacyHash, exerciseIds: [pickFor(s.name)] });
  }
}

const byExercise = async () => (await db.sets.toArray()).map((s) => s.exerciseId).sort();

const A: Entry = { name: 'Cable row', note: 'Close grip' };
const B: Entry = { name: 'Machine row', note: 'Wide grip' };
const C: Entry = { name: 'Cable row', reps: 12 };

describe('import identity (TF1-import)', () => {
  it('saves distinct reviewed row sessions and writes nothing on a repeat import', async () => {
    expect(await importFile(file([A, B]))).toHaveLength(2);
    expect((await db.sessions.toArray()).sort((a, b) => (a.importSeq ?? 0) - (b.importSeq ?? 0)).map((s) => [s.exerciseIds, s.note])).toEqual([
      [['cable-row'], 'Close grip'], [['machine-row'], 'Wide grip'],
    ]);
    // Sets are keyed by random ids: sorted before comparing (the review saw this flake on order).
    expect((await db.sets.toArray()).map((s) => [s.exerciseId, s.reps, s.load?.total, s.load?.unit]).sort()).toEqual([
      ['cable-row', 10, 50, 'lb'], ['machine-row', 10, 50, 'lb'],
    ]);
    expect(await importFile(file([A, B]))).toHaveLength(0);
    expect(await db.sessions.count()).toBe(2);
  });

  it('a note edited between imports is the same workout: nothing written, the stored note stays', async () => {
    await importFile(file([A, B]));
    expect(await importFile(file([{ ...A, note: 'Close grip, slow' }, B]))).toHaveLength(0);
    expect((await db.sessions.toArray()).map((s) => s.note).sort()).toEqual(['Close grip', 'Wide grip']);
  });

  it('a new entry at the front writes only itself', async () => {
    await importFile(file([A, B]));
    expect(await importFile(file([C, A, B]))).toHaveLength(1);
    expect((await db.sets.toArray()).map((s) => s.reps).sort()).toEqual([10, 10, 12]);
  });

  it('a reordered file writes nothing', async () => {
    await importFile(file([A, B, C]));
    expect(await importFile(file([C, B, A]))).toHaveLength(0);
  });

  it('two identical entries are both saved, then nothing again', async () => {
    expect(await importFile(file([A, A]))).toHaveLength(2);
    expect(await importFile(file([A, A]))).toHaveLength(0);
    expect(await byExercise()).toEqual(['cable-row', 'cable-row']);
  });

  describe('sessions imported before the fix (old hash)', () => {
    // Changed Dec 13 (open bug Dec 12, codex-tfa-legacy-ambiguity): this used to save B on the guess that
    // the old import kept A, but a file with a new entry in front looks the same, and then the guess
    // writes the stored workout again and drops the new one. SPEC 9.3 is silent: colliding sessions
    // that differ are held (nothing written, none called imported) and counted on the review screen.
    it('colliding sessions that differ are held: nothing written, not even on a repeat', async () => {
      const parsed = file([A, B]);
      await legacyImport(parsed, [0, 1]);
      const plan = planImport(parsed, { picks: { 0: 'cable-row', 1: 'machine-row' }, kinds: {}, edits: {} }, { planExercises, contextFor: () => context, existing: await importedHashes(db) });
      expect(plan.held).toBe(2);
      expect(plan.already).toBe(0);
      expect(plan.exercises.flatMap((e) => e.sessions).map((s) => [s.already, s.held])).toEqual([[false, true], [false, true]]);
      expect(await importFile(parsed)).toHaveLength(0);
      expect(await importFile(parsed)).toHaveLength(0);
      expect(await byExercise()).toEqual([]);
      expect(await db.sessions.count()).toBe(1);
    });
    it('a note edited since writes nothing', async () => {
      await legacyImport(file([A, C]), [0, 1]);
      expect(await importFile(file([{ ...A, note: 'Edited' }, C]))).toHaveLength(0);
    });
    it('a new entry at the front writes only itself', async () => {
      await legacyImport(file([A, C]), [0, 1]);
      expect(await importFile(file([{ name: 'Machine row', reps: 8 }, A, C]))).toHaveLength(1);
      expect((await db.sets.toArray()).map((s) => s.reps)).toEqual([8]);
    });
    it('a reordered file writes nothing', async () => {
      await legacyImport(file([A, C]), [0, 1]);
      expect(await importFile(file([C, A]))).toHaveLength(0);
    });
    it('two identical entries: the one the old import dropped is saved once, then nothing', async () => {
      const parsed = file([A, A]);
      await legacyImport(parsed, [0, 1]);
      expect(await importFile(parsed)).toHaveLength(1);
      expect(await importFile(parsed)).toHaveLength(0);
      expect(await db.sessions.count()).toBe(2);
    });
    it('a skipped entry never takes the old match of the session the old import saved', async () => {
      // Before the fix only the second of two colliding entries was imported (the first skipped).
      const parsed = file([A, B]);
      await legacyImport(parsed, [1]);
      expect(await importFile(parsed, [0])).toHaveLength(0);
      expect(await db.sessions.count()).toBe(1);
    });
  });
});
