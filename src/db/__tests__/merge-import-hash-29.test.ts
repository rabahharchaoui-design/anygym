// Issue #29: two phones imported the same history file, one before Dec 13 (its hash counted set notes),
// one after. Merge recognises the workout through either format and keeps this phone's copy. A workout
// that only has the same reps and load is another one and always comes in.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { parseImport, type ImportedSession } from '../../lib/import/anygymImportV1';
import { planImport, type LoadContext } from '../../lib/import/importPlan';
import { MATCH_DATA } from '../../data/importMatch';
import { exportBackup, restoreMerge } from '../backup';
import { makeGym } from '../gyms';
import { writeImport } from '../importHistory';
import { AnyGymDB } from '../schema';

const dbs: AnyGymDB[] = [];
afterEach(async () => {
  for (const d of dbs.splice(0)) await d.delete();
});
type RawSet = Record<string, unknown>;
type Entry = { name: string; planExercise?: string; loadType: string; note?: string; sessions: RawSet[][] };
const BENCH = 'Barbell Incline Bench Press';
const noted = (note?: string): RawSet[] => [{ reps: 10, weight: 50, ...(note ? { note } : {}) }, { reps: 8, weight: 60 }];
const entry = (sessions: RawSet[][], over: Partial<Entry> = {}): Entry => ({ name: 'Dumbbell Bench Press', loadType: 'dumbbell_each', sessions, ...over });

const context: LoadContext = { gymUnit: 'lb', olympic: 45, smith: 20, machineStart: 0, setupFor: () => { throw new Error('No setup needed'); } };
type Format = 'old' | 'new';
const hashOf = (s: ImportedSession, f: Format) => (f === 'old' ? (s.priorHash ?? s.hash) : s.hash);

/** A phone that imported these entries with a build of that format. */
async function phone(format: Format, entries: Entry[], unit = 'lb'): Promise<AnyGymDB> {
  const db = new AnyGymDB(`merge29-${crypto.randomUUID()}`);
  dbs.push(db);
  await db.open();
  const gym = makeGym({ name: 'Club', type: 'full', unit: 'lb', isActive: true }, 1);
  await db.gyms.add(gym);
  const parsed = parseImport({ format: 'anygym-import-v1', unit, exercises: entries.map((e) => ({ ...e, sessions: e.sessions.map((sets) => ({ sets })) })) });
  if (!parsed.ok) throw new Error(parsed.error);
  const plan = planImport(parsed, { picks: {}, kinds: {}, edits: {} }, { ...MATCH_DATA, contextFor: () => context, existing: new Set() });
  expect(plan.sessions).toHaveLength(parsed.sessions.length);
  await writeImport(plan.sessions.map((w, i) => ({ ...w, hash: hashOf(parsed.sessions[i]!, format) })), gym.id, [], db);
  return db;
}

const rows = async (db: AnyGymDB) => ({ sessions: await db.sessions.orderBy('id').toArray(), sets: await db.sets.orderBy('id').toArray() });
async function merge(from: AnyGymDB, into: AnyGymDB) {
  const parsed = parseBackup(serializeBackup(await exportBackup(from)));
  if (!parsed.ok) throw new Error(parsed.error);
  return restoreMerge(parsed.backup, into);
}

const DIRECTIONS: Array<[Format, Format]> = [['new', 'old'], ['old', 'new']];

describe.each(DIRECTIONS)('a %s format backup merged into a phone with the %s format', (from, into) => {
  const files: Array<[string, Entry[], string?]> = [
    ['a noted workout', [entry([noted('Slow')])]],
    ['the plan name and the file name differ', [entry([noted('Slow')], { name: 'Flat DB', planExercise: 'Dumbbell Bench Press' })]],
    ['in kg', [entry([noted('Slow')])], 'kg'],
    ['a barbell, plates listed or not', [entry([[{ reps: 5, weight: 70, plates: [45, 25], note: 'Paused' }], [{ reps: 5, weight: 45, note: 'Easy' }]], { name: BENCH, loadType: 'barbell_per_side' })]],
    ['reps only, warm ups, drops, unsure sets', [entry([[{ reps: 12, warmup: true, note: 'Light' }, { reps: 9, weight: 40, uncertain: true }, { reps: 8, weight: 60, dropTo: { reps: 6, weight: 40 } }]])]],
    ['equal workouts, some with the same note', [entry([noted('A'), noted('B'), noted('A'), noted('B')])]],
  ];
  it.each(files)('%s: there once, this phone keeps its own copy', async (_what, entries, unit) => {
    const a = await phone(from, entries, unit);
    const b = await phone(into, entries, unit);
    const before = await rows(b);
    expect(await merge(a, b)).toEqual({ workouts: 0, sets: 0 });
    expect(await rows(b)).toEqual(before);
  });

  it('control: workouts with the same reps and load that are not that one all come in', async () => {
    const one = entry([noted('Slow')]);
    const others: Array<[string, Entry[], number]> = [
      ['a second equal workout with the same note', [entry([noted('Slow'), noted('Slow')])], 1],
      ['a second equal workout with another note', [entry([noted('Slow'), noted('Fast')])], 1],
      // From an old format file only: its hash without a note is the very one the new format gives the first
      // of the two, so today's exact hash check takes them for one (as before #29; not decided here).
      ...(from === 'new' ? ([['a second equal workout with no note', [entry([noted('Slow'), noted()])], 1]] as Array<[string, Entry[], number]>) : []),
      ['the same sets under another name in the file', [entry([noted('Slow')], { name: 'Other press', planExercise: 'Dumbbell Bench Press' })], 1],
      ['another note only', [entry([noted('Fast')])], 1],
    ];
    for (const [what, entries, added] of others) {
      const b = await phone(into, [one]);
      expect((await merge(await phone(from, entries), b)).workouts, what).toBe(added);
      expect(await b.sessions.count(), what).toBe(1 + added);
    }
  });

  it('control: a workout logged by hand with the same sets comes in', async () => {
    const a = await phone(from, [entry([noted('Slow')])]);
    const [set] = await a.sets.toArray();
    await a.sessions.add({ id: 'real', gymId: (await a.gyms.toArray())[0]!.id, startedAt: 5000, endedAt: 6000, imported: false });
    await a.sets.add({ ...set!, id: 'real-1', sessionId: 'real' });
    const b = await phone(into, [entry([noted('Slow')])]);
    expect(await merge(a, b)).toEqual({ workouts: 1, sets: 1 });
    expect(await b.sessions.get('real')).toBeTruthy();
  });
});

describe('what cannot be proven comes in, as before', () => {
  it('a workout changed after the import is not taken for the file one', async () => {
    const a = await phone('new', [entry([noted('Slow')])]);
    const [set] = (await a.sets.toArray()).filter((s) => s.reps === 10);
    await a.sets.update(set!.id, { reps: 11 });
    const b = await phone('old', [entry([noted('Slow')])]);
    expect((await merge(a, b)).workouts).toBe(1);
  });

  it('an equal workout whose earlier twin was deleted could be either: it comes in', async () => {
    const a = await phone('new', [entry([noted('Slow'), noted('Slow')])]);
    const first = (await a.sessions.toArray()).find((s) => s.importSeq === 1)!;
    await a.sessions.delete(first.id);
    await a.sets.where('sessionId').equals(first.id).delete();
    const b = await phone('old', [entry([noted('Slow')])]);
    expect((await merge(a, b)).workouts).toBe(1);
  });
});
