// Review finding, Dec 27 (SPEC 9.3): can an import call a different workout "imported before" and leave it
// out? The file format has no dates or times, so a workout is its entry's name, exercise, load type and
// sets. Each case imports one file, then another, through the real plan and write.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { importedHashes, writeImport } from '../importHistory';
import { parseImport, type ImportedSession } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext, type ReviewChoices } from '../../lib/import/importPlan';

let db: AnyGymDB;
beforeEach(async () => {
  db = new AnyGymDB(`import-different-${crypto.randomUUID()}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const context: LoadContext = { gymUnit: 'lb', olympic: 45, smith: null, machineStart: null, setupFor: () => { throw new Error('Stack loads need no setup'); } };
const planExercises = [{ id: 'cable-row', name: 'Cable row', loadType: 'stack' as const }];

type RawSession = { date?: string; note?: string; reps?: number; setNote?: string };
type Entry = { name: string; planExercise?: string; sessions: RawSession[] };
function file(entries: Entry[]) {
  const parsed = parseImport({
    format: 'anygym-import-v1',
    unit: 'lb',
    exercises: entries.map(({ sessions, ...e }) => ({ ...e, loadType: 'stack', sessions: sessions.map(({ reps = 10, setNote, ...s }) => ({ ...s, sets: [{ reps, weight: 50, ...(setNote ? { note: setNote } : {}) }, { reps: 8, weight: 60 }] })) })),
  });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed;
}

/** Every entry is written as Cable row, whatever the file calls it. */
async function plan(entries: Entry[], anyway?: ReviewChoices['anyway']) {
  const parsed = file(entries);
  const picks = Object.fromEntries(entries.map((_, i) => [i, 'cable-row']));
  return { parsed, plan: planImport(parsed, { picks, kinds: {}, edits: {}, ...(anyway ? { anyway } : {}) }, { planExercises, contextFor: () => context, existing: await importedHashes(db) }) };
}
async function importFile(entries: Entry[], hashOf: (s: ImportedSession) => string = (s) => s.hash, anyway?: ReviewChoices['anyway']) {
  const { parsed, plan: p } = await plan(entries, anyway);
  const byHash = new Map(parsed.sessions.map((s) => [s.hash, hashOf(s)]));
  return (await writeImport(p.sessions.map((w) => ({ ...w, hash: byHash.get(w.hash)! })), 'gym', p.fills, db)).sessionIds.length;
}
const counts = async (entries: Entry[]) => {
  const { plan: p } = await plan(entries);
  return { write: p.sessions.length, already: p.already, held: p.held };
};

const CABLE: Entry = { name: 'Cable row', sessions: [{}] };
const SEATED: Entry = { name: 'Seated low row', sessions: [{}] };

describe('a different workout is never silently called imported', () => {
  it('two source names, one exercise, equal sets, in one file: both written, and a repeat writes nothing', async () => {
    expect(await importFile([CABLE, SEATED])).toBe(2);
    expect(await counts([CABLE, SEATED])).toEqual({ write: 0, already: 2, held: 0 });
  });

  it('the second name arrives in a later file that still has the first: only it is written', async () => {
    await importFile([CABLE]);
    expect(await counts([CABLE, SEATED])).toEqual({ write: 1, already: 1, held: 0 });
  });

  it('reproduction: the second name in a file of its own is held for the person, not called imported', async () => {
    await importFile([CABLE]);
    expect(await counts([SEATED])).toEqual({ write: 0, already: 0, held: 1 });
  });

  it('Import anyway writes a held workout once; the same file again then writes nothing', async () => {
    await importFile([CABLE]);
    const before = { sessions: await db.sessions.toArray(), sets: await db.sets.toArray() };
    expect(await importFile([SEATED], undefined, { 1: true })).toBe(1);
    expect(await db.sessions.count()).toBe(2);
    for (const s of before.sessions) expect(await db.sessions.get(s.id)).toEqual(s);
    for (const x of before.sets) expect(await db.sets.get(x.id)).toEqual(x);
    expect(await counts([SEATED])).toEqual({ write: 0, already: 1, held: 0 });
    expect(await counts([CABLE])).toEqual({ write: 0, already: 1, held: 0 });
  });

  it('one stored workout holds one of two equal ones under another name: the other is new', async () => {
    await importFile([CABLE]);
    expect(await counts([{ name: 'Seated low row', sessions: [{}, {}] }])).toEqual({ write: 1, already: 0, held: 1 });
  });

  it('the pre Dec 11 hash had no entry name: a row stored under another name is held too', async () => {
    const row = (name: string): Entry => ({ name, planExercise: 'Row', sessions: [{}] });
    await importFile([row('Cable row')], (s) => s.legacyHash);
    expect(file([row('Seated low row')]).sessions[0]!.legacyHash).toBe(file([row('Cable row')]).sessions[0]!.legacyHash);
    expect(await counts([row('Seated low row')])).toEqual({ write: 0, already: 0, held: 1 });
    expect(await counts([row('Cable row')])).toEqual({ write: 0, already: 1, held: 0 });
  });

  it('a stored row that does not know its name, matched by sets alone, is held', async () => {
    await importFile([{ ...CABLE, sessions: [{ setNote: 'Slow' }] }], (s) => s.priorHash!);
    await db.sets.toCollection().modify((x) => { delete x.importMap; });
    expect(await counts([{ ...CABLE, sessions: [{ setNote: 'Fast' }] }])).toEqual({ write: 0, already: 0, held: 1 });
  });
});

describe('a true duplicate still never doubles', () => {
  it('the same name in other case or punctuation is the same entry', async () => {
    await importFile([CABLE]);
    expect(await counts([{ ...CABLE, name: 'Cable-Row' }])).toEqual({ write: 0, already: 1, held: 0 });
  });

  it('names with no Latin letters are compared as written', async () => {
    await importFile([{ name: 'تجديف', sessions: [{}] }]);
    expect(await counts([{ name: 'تجديف', sessions: [{}] }])).toEqual({ write: 0, already: 1, held: 0 });
    expect(await counts([{ name: 'سحب', sessions: [{}] }])).toEqual({ write: 0, already: 0, held: 1 });
  });

  it.each([
    ['current', (s: ImportedSession) => s.hash],
    ['TF1-import', (s: ImportedSession) => s.priorHash ?? s.hash],
    ['Dec 11', (s: ImportedSession) => s.intermediateHash],
    ['pre Dec 11', (s: ImportedSession) => s.legacyHash],
  ])('the very same file, stored with the %s hash: nothing written, nothing held', async (_what, hashOf) => {
    const entries: Entry[] = [{ ...CABLE, sessions: [{ note: 'One', setNote: 'Slow' }, { reps: 12 }] }, { ...SEATED, sessions: [{ reps: 6 }] }];
    expect(await importFile(entries, hashOf)).toBe(3);
    expect(await counts(entries)).toEqual({ write: 0, already: 3, held: 0 });
  });
});

describe('days and times: the format has none', () => {
  it('two equal workouts on different days, or the same day at different times, are both kept in one file', async () => {
    for (const [i, dates] of [['2026-11-02', '2026-11-05'], ['2026-11-02T08:00', '2026-11-02T18:00']].entries()) {
      await db.sessions.clear();
      await db.sets.clear();
      const entries = [{ ...CABLE, sessions: dates.map((date) => ({ date })) }];
      expect(await importFile(entries), String(i)).toBe(2);
      expect(await counts(entries)).toEqual({ write: 0, already: 2, held: 0 });
    }
  });

  // The limit of the format: with the same name, exercise and sets, a second file's workout cannot be told
  // from the same file again, which must never double. The review screen tags it "Already imported".
  it('an equal workout of the same name in a second file reads as the same one, whatever date it carries', async () => {
    await importFile([{ ...CABLE, sessions: [{ date: '2026-11-02' }] }]);
    expect(await counts([{ ...CABLE, sessions: [{ date: '2026-11-05' }] }])).toEqual({ write: 0, already: 1, held: 0 });
    expect(await counts([{ ...CABLE, sessions: [{ date: '2026-11-02' }, { date: '2026-11-05' }] }])).toEqual({ write: 1, already: 1, held: 0 });
  });
});
