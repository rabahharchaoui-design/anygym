import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../../../db/schema';
import type { Load } from '../../../db/types';
import { setsOf, startWorkout } from '../../../db/workouts';
import { writeDrafts, type Draft } from '../../../lib/drafts';
import { createLogQueue } from '../../../lib/logQueue';
import { PICTURE_CACHES } from '../../../lib/photoWarm';
import { slotChanges } from '../../../lib/setTable';
import { failedRows, submitRow, type Deps } from '../rowLog';

// PLAN R7 (4): a logged set on a full phone. The picture cache is freed once and the write tried
// once more (the set wins over cached pictures); still full, the set stays unsaved (Retry), never
// acknowledged.

const quota = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
const b135: Load = { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] };
let db: AnyGymDB;
let name: string;
let n = 0;
let deleted: string[] = [];

beforeEach(async () => {
  name = `anygym-rowlog-r7-${n++}`;
  db = new AnyGymDB(name);
  await db.open();
  deleted = [];
  vi.stubGlobal('caches', { delete: async (c: string) => (deleted.push(c), true) });
});
afterEach(async () => {
  db.close();
  await new AnyGymDB(name).delete();
  vi.unstubAllGlobals();
});

function setup() {
  const disk = new Map<string, string>();
  const storage = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) };
  const deps: Deps = { db, storage, queue: createLogQueue(), makeId: () => `id-${Math.random()}` };
  return deps;
}

async function tapped(deps: Deps) {
  const s = await startWorkout('g', db);
  const draft: Draft = { id: 'a', load: b135, plates: [45], reps: 8, rev: 1, submitted: 1 };
  writeDrafts(s.id, slotChanges('squat', [], [draft]), deps.storage);
  return { s, draft };
}

const failing = (times: number) => {
  let left = times;
  return () => {
    if (left > 0) {
      left--;
      throw quota();
    }
  };
};

describe('a logged set on a full phone (PLAN R7 4)', () => {
  it('the set write is full once: pictures go, the set is saved and acknowledged', async () => {
    const deps = setup();
    const { s, draft } = await tapped(deps);
    db.sets.hook('creating', failing(1));
    const landed = vi.fn();
    expect(await submitRow(s.id, 'squat', draft, { ...deps, onLanded: landed })).toBe(true);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await setsOf(s.id, db)).map((x) => x.reps)).toEqual([8]);
    expect(landed).toHaveBeenCalled();
  });

  it('the journal write is full once: pictures go, the set is saved', async () => {
    const deps = setup();
    const { s, draft } = await tapped(deps);
    db.journal.hook('creating', failing(1));
    expect(await submitRow(s.id, 'squat', draft, deps)).toBe(true);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect((await setsOf(s.id, db)).map((x) => x.reps)).toEqual([8]);
  });

  it('still full after freeing: not saved, not acknowledged, the row stays failed for Retry', async () => {
    const deps = setup();
    const { s, draft } = await tapped(deps);
    db.sets.hook('creating', failing(99));
    const landed = vi.fn();
    expect(await submitRow(s.id, 'squat', draft, { ...deps, onLanded: landed })).toBe(false);
    expect(deleted).toEqual([...PICTURE_CACHES]);
    expect(landed).not.toHaveBeenCalled();
    expect(await setsOf(s.id, db)).toEqual([]);
    expect((await failedRows(s.id, deps)).map((f) => f.draft.id)).toEqual(['a']);
  });
});
