// Open bug Dec 13 (codex-tfa-import-set-note): re-importing a file after one kind of edit. A note, the
// session's or a set's, is no part of what a workout is: nothing new is written and the stored note
// stays. Reps, load and the set's kind are: the edited session is a new workout. A file imported by the
// TF1-import build (its hash counted set notes) still matches when imported again unchanged, and no
// stored row is ever changed by a repeat import.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { contentHash, parseImport, type ParsedImport } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext } from '../../lib/import/importPlan';

type RawSet = { reps: number; weight: number; note?: string; warmup?: boolean };
type Raw = { note?: string; sets: RawSet[] };
const BASE: Raw = { note: 'Felt good', sets: [{ reps: 10, weight: 50, note: 'Slow' }, { reps: 8, weight: 60 }] };
const parse = (session: Raw): ParsedImport => {
  const parsed = parseImport({ format: 'anygym-import-v1', unit: 'lb', exercises: [{ name: 'Cable row', planExercise: 'Row', loadType: 'stack', sessions: [session] }] });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed;
};
const context: LoadContext = { gymUnit: 'lb', olympic: 45, smith: null, machineStart: null, setupFor: () => { throw new Error('Stack imports need no plate setup'); } };

let db: AnyGymDB;
beforeEach(async () => { db = new AnyGymDB(`reimport-edits-${crypto.randomUUID()}`); await db.open(); });
afterEach(async () => { await db.delete(); });

async function importOnce(parsed: ParsedImport) {
  const plan = planImport(parsed, { picks: { 0: 'cable-row' }, kinds: {}, edits: {} }, {
    planExercises: [{ id: 'cable-row', name: 'Cable row', loadType: 'stack' }],
    contextFor: () => context,
    existing: await importedHashes(db),
  });
  expect(plan.open).toHaveLength(0);
  return (await writeImport(plan.sessions, 'gym', plan.fills, db)).sessionIds.length;
}
const snapshot = async () => ({ sessions: await db.sessions.orderBy('id').toArray(), sets: await db.sets.orderBy('id').toArray() });

describe('re-import after an edit', () => {
  const same: Array<[string, Raw]> = [
    ['a set note edited', { ...BASE, sets: [{ ...BASE.sets[0]!, note: 'Controlled' }, BASE.sets[1]!] }],
    ['a set note removed', { ...BASE, sets: [{ reps: 10, weight: 50 }, BASE.sets[1]!] }],
    ['a set note added', { ...BASE, sets: [BASE.sets[0]!, { ...BASE.sets[1]!, note: 'Grip slipped' }] }],
    ['the session note edited', { ...BASE, note: 'Tired' }],
  ];
  it.each(same)('%s: the same workout, nothing written, stored rows unchanged', async (_what, edited) => {
    expect(await importOnce(parse(BASE))).toBe(1);
    const before = await snapshot();
    expect(await importOnce(parse(edited))).toBe(0);
    expect(await snapshot()).toEqual(before);
    expect(before.sets.map((s) => s.note).sort()).toEqual(['Slow', undefined].sort());
  });

  const different: Array<[string, Raw]> = [
    ['reps changed', { ...BASE, sets: [{ ...BASE.sets[0]!, reps: 12 }, BASE.sets[1]!] }],
    ['load changed', { ...BASE, sets: [{ ...BASE.sets[0]!, weight: 55 }, BASE.sets[1]!] }],
    ['a set made a warm up', { ...BASE, sets: [{ ...BASE.sets[0]!, warmup: true }, BASE.sets[1]!] }],
  ];
  it.each(different)('%s: a new workout is written, the stored one is untouched', async (_what, edited) => {
    expect(await importOnce(parse(BASE))).toBe(1);
    const before = await snapshot();
    expect(await importOnce(parse(edited))).toBe(1);
    const after = await snapshot();
    expect(after.sessions).toHaveLength(2);
    for (const s of before.sessions) expect(after.sessions).toContainEqual(s);
    for (const s of before.sets) expect(after.sets).toContainEqual(s);
  });

  it('a file imported by the TF1-import build (set notes in its hash) still matches unchanged', async () => {
    const parsed = parse(BASE);
    const s = parsed.sessions[0]!;
    // What that build stored: v2 over the sets with their notes, first of its kind.
    const tf1 = contentHash({ v: 2, p: s.planExercise, n: s.name, t: s.loadType, u: 'lb', s: s.sets, o: 0 });
    expect(s.priorHash).toBe(tf1);
    expect(s.hash).not.toBe(tf1);
    await db.sessions.add({ id: 'tf1', gymId: 'gym', startedAt: 1, imported: true, importSeq: 1, importHash: tf1, exerciseIds: ['cable-row'] });
    expect(await importOnce(parsed)).toBe(0);
    expect(await db.sessions.count()).toBe(1);
  });

  it('a session with no set notes keeps the hash the TF1-import build gave it', () => {
    const s = parse({ sets: [{ reps: 10, weight: 50 }] }).sessions[0]!;
    expect(s.priorHash).toBeUndefined();
    expect(s.hash).toBe(contentHash({ v: 2, p: s.planExercise, n: s.name, t: s.loadType, u: 'lb', s: s.sets, o: 0 }));
  });
});
