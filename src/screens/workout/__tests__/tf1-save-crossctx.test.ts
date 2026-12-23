// TF1 (bughunt 1223-1229 #1): "Finish can omit a set submitted in another app context". Two tabs are
// two module instances (own memory, own log queue, own Dexie connection) on one IndexedDB and one
// phone localStorage. Tab A taps Log exactly as useLogRow.log does (rowsOf, markSubmitted,
// writeDrafts, all in the tap's own task); tab B runs Finish's own transaction. Pins the safe order:
// the tap's durable drafts copy (anygym-drafts in db.kv, with the submitted mark) is a readwrite
// IndexedDB transaction created in the tap's task, and IndexedDB runs overlapping readwrite
// transactions in creation order across connections, so Finish's check (workoutFinish.ts
// hasUnresolvedSubmission) sees it even before the journal or the set write has started.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Load } from '../../../db/types';

const lb = (total: number): Load => ({ kind: 'single', unit: 'lb', total });

function phoneStorage() {
  const disk = new Map<string, string>();
  return {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  };
}

/** One app context: fresh modules, so its own drafts memory, log queue and database connection. */
async function tab() {
  vi.resetModules();
  const [workouts, rowLog, setTable, drafts, ids, schema] = await Promise.all([
    import('../../../db/workouts'),
    import('../rowLog'),
    import('../../../lib/setTable'),
    import('../../../lib/drafts'),
    import('../../../db/ids'),
    import('../../../db/schema'),
  ]);
  return { workouts, rowLog, setTable, drafts, ids, db: schema.db };
}
type Tab = Awaited<ReturnType<typeof tab>>;

/** useLogRow.log lines 51-53, synchronous: the row is marked submitted and stored; no write yet. */
function tapLog(t: Tab, sessionId: string, exerciseId: string, reps: number) {
  const before = t.rowLog.rowsOf(sessionId, exerciseId);
  const marked = t.setTable.markSubmitted(before, [], 0, { load: lb(100), type: 'normal', gymId: 'g', reps }, t.ids.newId);
  t.drafts.writeDrafts(sessionId, t.setTable.slotChanges(exerciseId, before, marked.slots));
  return marked.draft;
}

let A: Tab;
let B: Tab;
beforeEach(async () => {
  vi.stubGlobal('localStorage', phoneStorage());
  A = await tab();
  B = await tab();
  await A.db.open();
  await B.db.open();
});
afterEach(async () => {
  A.db.close();
  B.db.close();
  await A.db.delete();
  vi.unstubAllGlobals();
});

describe('TF1 bug 1: a Log tapped in one tab while another tab finishes', () => {
  it('Finish started in the very task of the tap, before the journal or the set write: refused, then the set saves and Finish counts it', async () => {
    const s = await A.workouts.startWorkout('g', A.db);
    const first = tapLog(A, s.id, 'ex', 8);
    expect(await A.rowLog.submitRow(s.id, 'ex', first)).toBe(true);

    // The second Log: marked in tab A, and tab B's Finish starts in the same task. Tab A's write
    // (journal, then the set) has not even been asked for yet.
    const second = tapLog(A, s.id, 'ex', 6);
    const finish = B.workouts.finishWorkout(s.id, B.db);
    await expect(finish).rejects.toBeInstanceOf(B.workouts.UnsavedWritesError);
    expect((await B.db.sessions.get(s.id))?.endedAt).toBeUndefined();

    // Tab A's write now runs and lands; Finish in tab B then saves both sets.
    expect(await A.rowLog.submitRow(s.id, 'ex', second)).toBe(true);
    const done = await B.workouts.finishWorkout(s.id, B.db);
    expect(done).toMatchObject({ saved: true, sets: 2 });
    expect((await B.db.sets.where('sessionId').equals(s.id).toArray()).map((x) => x.reps).sort()).toEqual([6, 8]);
  });

  it('Finish committed before the tap: the Log is refused, its values stay on the row and the set is not acknowledged', async () => {
    const s = await A.workouts.startWorkout('g', A.db);
    const first = tapLog(A, s.id, 'ex', 8);
    expect(await A.rowLog.submitRow(s.id, 'ex', first)).toBe(true);
    expect(await B.workouts.finishWorkout(s.id, B.db)).toMatchObject({ saved: true, sets: 1 });

    // Tab A did not hear of it yet and logs another set.
    const landed = vi.fn();
    const late = tapLog(A, s.id, 'ex', 6);
    expect(await A.rowLog.submitRow(s.id, 'ex', late, { onLanded: landed })).toBe(false); // useLogRow says "Could not save that set"
    expect(landed).not.toHaveBeenCalled();
    expect(await A.db.sets.where('sessionId').equals(s.id).count()).toBe(1);
    const row = A.rowLog.rowsOf(s.id, 'ex')[0];
    expect(row).toMatchObject({ id: late.id, reps: 6, load: lb(100) });
    expect(row?.submitted).toBeDefined(); // still marked: shown again as not saved, never as saved
  });
});
