import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { attachWarm, dropWarmLive, warmCount, warmStart } from '../warmLive';
import type { LiveState } from '../../lib/liveState';
import type { WorkoutSet } from '../types';

// PLAN PERF1 (B): a kept read is drawn again at once, never after a write that touched it.

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-warm-${n++}`);
  await db.open();
});
afterEach(async () => {
  dropWarmLive();
  delete (globalThis as { __anygymFailReads?: unknown }).__anygymFailReads;
  await db.delete();
});

const set = (id: string, sessionId: string, reps = 5) => ({ id, sessionId, exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps }) as unknown as WorkoutSet;
const turns = (k = 8) => new Promise<void>((r) => {
  const go = (i: number) => (i ? setTimeout(() => go(i - 1), 0) : r());
  go(k);
});

/** A screen holding the read: its states, and how many times the query really ran. */
function screen(key: string, sessionId = 's1') {
  const calls = { n: 0 };
  const query = () => {
    calls.n++;
    return db.sets.where('sessionId').equals(sessionId).toArray();
  };
  const states: LiveState<WorkoutSet[]>[] = [];
  let wake: (() => void) | null = null;
  const release = attachWarm({ key }, query, (s) => {
    states.push(s);
    wake?.();
  });
  const next = (pred: (s: LiveState<WorkoutSet[]>) => boolean) =>
    new Promise<LiveState<WorkoutSet[]>>((r) => {
      const check = () => {
        const s = states.at(-1);
        if (s && pred(s)) r(s);
      };
      wake = check;
      check();
    });
  return { calls, states, release, next };
}

describe('warm live reads', () => {
  it('a screen shown again draws its last answer at once, with no read at all', async () => {
    await db.sets.put(set('a', 's1'));
    const first = screen('t.sets');
    expect((await first.next((s) => s.ready)).data).toHaveLength(1);
    first.release();
    await turns();
    expect(warmStart<WorkoutSet[]>('t.sets')?.data).toHaveLength(1);
    const again = screen('t.sets');
    expect(again.states[0]?.data).toHaveLength(1);
    await turns();
    expect(first.calls.n + again.calls.n).toBe(1);
    again.release();
  });

  it('a write to another table keeps it; a write to what it read drops it in the write itself', async () => {
    await db.sets.put(set('a', 's1'));
    const s = screen('t.sets');
    await s.next((x) => x.ready);
    s.release();
    await turns();
    await db.gyms.put({ id: 'g2', name: 'Hotel' } as never);
    await turns();
    expect(warmStart('t.sets')).not.toBeNull();
    await db.sets.put(set('b', 's1'));
    // Straight after the awaited write: never served, not even for a moment.
    expect(warmStart('t.sets')).toBeNull();
    await turns();
    expect(warmStart('t.sets')).toBeNull();
    expect(warmCount()).toBe(0);
    const back = screen('t.sets');
    expect(back.states).toHaveLength(0);
    expect((await back.next((x) => x.ready)).data).toHaveLength(2);
    back.release();
  });

  it('an edit in place and a delete are seen too', async () => {
    await db.sets.bulkPut([set('a', 's1'), set('b', 's1')]);
    for (const write of [() => db.sets.update('a', { reps: 9 }), () => db.sets.delete('b')]) {
      const s = screen('t.sets');
      await s.next((x) => x.ready);
      s.release();
      await turns();
      expect(warmStart('t.sets')).not.toBeNull();
      await write();
      expect(warmStart('t.sets')).toBeNull();
      await turns();
    }
    const s = screen('t.sets');
    const got = await s.next((x) => x.ready);
    expect(got.data?.map((x) => [x.id, x.reps])).toEqual([['a', 9]]);
    s.release();
  });

  it('a screen on view gets the new answer, and is not served while it is being read again', async () => {
    await db.sets.put(set('a', 's1'));
    const s = screen('t.sets');
    await s.next((x) => x.ready && x.data?.length === 1);
    await db.sets.put(set('b', 's1'));
    expect(warmStart('t.sets')).toBeNull();
    expect((await s.next((x) => x.data?.length === 2)).data).toHaveLength(2);
    await turns();
    expect(warmStart<WorkoutSet[]>('t.sets')?.data).toHaveLength(2);
    s.release();
  });

  it('a restore drops every kept read; another day is never served', async () => {
    const s = screen('t.sets');
    await s.next((x) => x.ready);
    s.release();
    await turns();
    expect(warmStart('t.sets', Date.now() + 2 * 86_400_000)).toBeNull();
    expect(warmStart('t.sets')).not.toBeNull();
    dropWarmLive();
    expect(warmStart('t.sets')).toBeNull();
    expect(warmCount()).toBe(0);
  });

  it('a failed read is never served, and memory holds at most 40 reads without a screen', async () => {
    (globalThis as { __anygymFailReads?: unknown }).__anygymFailReads = true;
    const bad = screen('t.bad');
    expect((await bad.next((x) => x.ready)).error).toBeTruthy();
    bad.release();
    expect(warmStart('t.bad')).toBeNull();
    delete (globalThis as { __anygymFailReads?: unknown }).__anygymFailReads;
    for (let i = 0; i < 45; i++) {
      const s = screen(`t.many.${i}`, `s${i}`);
      await s.next((x) => x.ready);
      s.release();
    }
    expect(warmCount()).toBe(40);
    expect(warmStart('t.many.0')).toBeNull();
    expect(warmStart('t.many.44')).not.toBeNull();
  });

  it('a read long ago is drawn at once and read again quietly', async () => {
    await db.sets.put(set('a', 's1'));
    const s = screen('t.sets');
    await s.next((x) => x.ready);
    s.release();
    await turns();
    const calls = { n: 0 };
    const states: LiveState<unknown>[] = [];
    const release = attachWarm({ key: 't.sets', refreshAfterMs: 1000 }, () => (calls.n++, db.sets.toArray()), (x) => states.push(x), Date.now() + 5000);
    expect(states).toHaveLength(1);
    await turns();
    expect(calls.n).toBe(1);
    release();
  });
});
