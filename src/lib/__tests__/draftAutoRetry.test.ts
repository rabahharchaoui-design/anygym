// The retry nobody asked for (lib/draftAutoRetry.ts) never destroys or brings back anything: two app
// contexts (tabs) over one phone. Tab A's write is refused by both stores, storage recovers, tab B
// goes on, then A's retry runs. Before this, A's retry was an ordinary write of A's stale rows.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../../db/types';
import { DRAFTS, drain, freshPhone, lb, refusePuts, tab, type Phone, type Tab } from '../../screens/workout/__tests__/twoContexts';

const KEY = 'ex@0';
const row = (reps: number, id = `r${reps}`, rev = 1) => ({ id, load: lb(100), reps, rev });
const open = (id: string, startedAt = 1): Session => ({ id, gymId: 'g', startedAt, imported: false, exerciseIds: [] });

let a: Tab;
let b: Tab;
let phone: Phone;
let idb: ReturnType<typeof refusePuts>;
let back: Set<() => void>;

/** What each store holds for a workout: row key -> reps. */
const held = async (session = 's1') => {
  const reps = (v: string | null | undefined) => Object.fromEntries(Object.entries((JSON.parse(v ?? '{}') as Record<string, Record<string, { reps: number }>>)[session] ?? {}).map(([k, d]) => [k, d.reps]));
  return { local: reps(phone.getItem(DRAFTS)), idb: reps((await b.db.kv.get(DRAFTS))?.value) };
};
const both = (refuse: boolean) => void (phone.refuse = idb.mirror = refuse);
/** Tab A is back in front (online): its retry runs, and everything it starts lands. */
const retryA = async () => {
  for (const fn of [...back]) fn();
  await drain(a, b);
};
/** A's write of `reps`, refused by both stores; then storage works again. */
const failA = async (reps = 5, key = KEY) => {
  both(true);
  a.drafts.saveDraft('s1', key, row(reps));
  await drain(a, b);
  expect(a.drafts.draftsUnsaved()).toBe(true);
  both(false);
};
const saveB = async (reps: number, key = KEY, session = 's1') => {
  b.drafts.saveDraft(session, key, row(reps));
  await drain(a, b);
};

beforeEach(async () => {
  a = await tab();
  b = await tab();
  phone = await freshPhone(a, b);
  idb = refusePuts();
  back = new Set();
  vi.stubGlobal('addEventListener', (type: string, fn: () => void) => void (type === 'online' && back.add(fn)));
  vi.stubGlobal('removeEventListener', (type: string, fn: () => void) => void (type === 'online' && back.delete(fn)));
  await b.db.sessions.put(open('s1'));
});
afterEach(async () => {
  a.drafts.clearSessionDrafts('s1');
  await drain(a, b);
  idb.restore();
  vi.unstubAllGlobals();
});

describe('the retry of one tab against another tab', () => {
  it('nothing else changed: the retry stores the row and the warning goes', async () => {
    await failA(5);
    await retryA();
    expect(await held()).toEqual({ local: { [KEY]: 5 }, idb: { [KEY]: 5 } });
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it('B typed a newer value: it stays in both stores; A keeps its own in memory and still says so', async () => {
    await failA(5);
    await saveB(12);
    await retryA();
    expect(await held()).toEqual({ local: { [KEY]: 12 }, idb: { [KEY]: 12 } });
    expect(a.drafts.loadDraft('s1', KEY)?.reps).toBe(5);
    expect(a.drafts.draftsUnsaved()).toBe(true);
  });

  it('B cleared the row (logged or removed): it never comes back, whether or not it was stored before', async () => {
    await saveB(3);
    await failA(5);
    b.drafts.clearDraft('s1', KEY);
    await drain(a, b);
    await retryA();
    expect(await held()).toEqual({ local: {}, idb: {} });
  });

  it('B typed into and cleared a row storage never had from A: it never comes back', async () => {
    await failA(5);
    await saveB(12);
    b.drafts.clearDraft('s1', KEY);
    await drain(a, b);
    await retryA();
    expect(await held()).toEqual({ local: {}, idb: {} });
  });

  it('a later failed change in A never makes an earlier row look current: B keeps its value, A\'s new one is stored', async () => {
    await saveB(3, 'ex@1');
    await failA(5);
    await saveB(12);
    await failA(7, 'ex@1');
    await retryA();
    expect(await held()).toEqual({ local: { [KEY]: 12, 'ex@1': 7 }, idb: { [KEY]: 12, 'ex@1': 7 } });
  });

  it('B changed another row: A\'s change to a stored row is saved beside it', async () => {
    await saveB(3);
    await failA(5);
    await saveB(8, 'ex@1');
    await retryA();
    expect(await held()).toEqual({ local: { [KEY]: 5, 'ex@1': 8 }, idb: { [KEY]: 5, 'ex@1': 8 } });
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it('the stores cannot be read: nothing is written, the warning stays; the lifter\'s own next change is', async () => {
    await failA(5);
    const read = phone.getItem;
    phone.getItem = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
    await retryA();
    phone.getItem = read;
    expect(await held()).toEqual({ local: {}, idb: {} });
    expect(a.drafts.draftsUnsaved()).toBe(true);
    a.drafts.saveDraft('s1', KEY, row(6));
    await drain(a, b);
    expect(await held()).toEqual({ local: { [KEY]: 6 }, idb: { [KEY]: 6 } });
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it.each([false, true])('B finished the workout and started the next (IndexedDB refuses A: %s): only the next one is stored, and A stops', async (refused) => {
    await failA(5);
    await b.db.sessions.update('s1', { endedAt: 2 });
    b.drafts.clearSessionDrafts('s1');
    await b.db.sessions.put(open('s2', 3));
    await saveB(9, KEY, 's2');
    idb.mirror = refused;
    await retryA();
    expect(await held('s1')).toEqual({ local: {}, idb: {} });
    expect(await held('s2')).toEqual({ local: { [KEY]: 9 }, idb: { [KEY]: 9 } });
    expect(back.size).toBe(0); // no timer or listener left
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it('B discarded the workout: A stops and writes nothing', async () => {
    await failA(5);
    await b.db.sessions.delete('s1');
    await retryA();
    expect(await held()).toEqual({ local: {}, idb: {} });
    expect(back.size).toBe(0);
  });
});

describe('put back by Restore or by Undo of Finish', () => {
  it('both stores refuse: told; the retry stores it', async () => {
    both(true);
    a.drafts.replaceDrafts({ s1: { [KEY]: row(5) } });
    await drain(a, b);
    expect(a.drafts.draftsOnlyInMemory()).toBe(true);
    expect(a.drafts.draftsUnsaved()).toBe(true);
    both(false);
    await retryA();
    expect(await held()).toEqual({ local: { [KEY]: 5 }, idb: { [KEY]: 5 } });
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it.each(['local', 'idb'] as const)('only %s refuses: not told', async (which) => {
    if (which === 'local') phone.refuse = true;
    else idb.mirror = true;
    a.drafts.replaceDrafts({ s1: { [KEY]: row(5) } });
    await drain(a, b);
    expect(a.drafts.draftsUnsaved()).toBe(false);
    expect(a.drafts.draftsOnlyInMemory()).toBe(false);
  });
});
