// The drafts' own retry (lib/draftAutoRetry.ts), with a second tab to prove that nothing newer is
// overwritten and nothing removed comes back: while IndexedDB is the authority and refuses, nothing goes
// to localStorage alone; and a change refused while IndexedDB could not even be read is retried.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '../../db/types';
import { DRAFTS, drain, freshPhone, lb, refusePuts, tab, type Phone, type Tab } from '../../screens/workout/__tests__/twoContexts';

const X = 'ex@0';
const Y = 'ex@1';
const row = (reps: number, rev = 1) => ({ id: `r${reps}`, load: lb(100), reps, rev });
const session: Session = { id: 's1', gymId: 'g', startedAt: 1, imported: false, exerciseIds: [] };

let a: Tab;
let b: Tab;
let phone: Phone;
let idb: ReturnType<typeof refusePuts>;
let reads: { refuse: boolean };
let back: Set<() => void>;
const get = IDBObjectStore.prototype.get;

const reps = (v: string | null | undefined) => Object.fromEntries(Object.entries((JSON.parse(v ?? '{}') as Record<string, Record<string, { reps: number }>>).s1 ?? {}).map(([k, d]) => [k, d.reps]));
const held = async () => ({ local: reps(phone.getItem(DRAFTS)), idb: reps((await b.db.kv.get(DRAFTS))?.value) });
const save = async (t: Tab, key: string, n: number) => {
  t.drafts.saveDraft('s1', key, row(n));
  await drain(a, b);
};
/** Tab A is back in front (online): its retry runs. */
const retryA = async () => {
  for (const fn of [...back]) fn();
  await drain(a, b);
};

beforeEach(async () => {
  a = await tab();
  b = await tab();
  phone = await freshPhone(a, b);
  idb = refusePuts();
  reads = { refuse: false };
  IDBObjectStore.prototype.get = function (this: IDBObjectStore, k: IDBValidKey | IDBKeyRange) {
    if (reads.refuse && this.name === 'kv' && k === DRAFTS) throw new DOMException('injected read failure', 'UnknownError');
    return get.call(this, k);
  };
  back = new Set();
  vi.stubGlobal('addEventListener', (type: string, fn: () => void) => void (type === 'online' && back.add(fn)));
  vi.stubGlobal('removeEventListener', (type: string, fn: () => void) => void (type === 'online' && back.delete(fn)));
  await b.db.sessions.put(session);
});
afterEach(async () => {
  reads.refuse = false;
  a.drafts.clearSessionDrafts('s1');
  await drain(a, b);
  idb.restore();
  IDBObjectStore.prototype.get = get;
  vi.unstubAllGlobals();
});

describe('localStorage works again while IndexedDB, the authority, refuses', () => {
  /** X=5 is in IndexedDB alone; then localStorage takes writes and IndexedDB does not; A's Y=8 is in no store; A's retry runs. */
  const swapped = async () => {
    phone.refuse = true;
    await save(a, X, 5);
    phone.refuse = false;
    idb.mirror = true;
    await save(a, Y, 8);
    await retryA();
  };
  const localY = () => reps(phone.getItem(DRAFTS))[Y];

  it('the retry puts nothing in localStorage alone, and the line stays until IndexedDB takes the change', async () => {
    await swapped();
    expect(await held()).toEqual({ local: {}, idb: { [X]: 5 } });
    expect(a.drafts.draftsUnsaved()).toBe(true);
    idb.mirror = false;
    await save(a, X, 6);
    expect(await held()).toEqual({ local: { [X]: 6, [Y]: 8 }, idb: { [X]: 6, [Y]: 8 } });
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it('another tab removed the row, then this tab types in another one: the removed row never comes back', async () => {
    await swapped();
    b.drafts.sessionDrafts('s1');
    b.drafts.clearDraft('s1', Y);
    await drain(a, b);
    await save(a, X, 6);
    expect(localY()).toBeUndefined();
  });

  it('another tab typed a newer value, then this tab types in another row: the newer value stays', async () => {
    await swapped();
    await save(b, Y, 20);
    await save(a, X, 6);
    expect(localY()).toBe(20);
  });

  it('localStorage held a row only the other tab had: the retry never erases it', async () => {
    idb.mirror = true;
    await save(b, 'ex@2', 7);
    idb.mirror = false;
    await swapped();
    expect(reps(phone.getItem(DRAFTS))).toEqual({ 'ex@2': 7 });
  });
});

describe('(b) IndexedDB could not be read when the change was refused', () => {
  /** X stored, then a change to `key` that no store takes, IndexedDB unreadable; then all works again. */
  const failed = async (key: string, n: number) => {
    await save(a, X, 3);
    phone.refuse = idb.mirror = reads.refuse = true;
    await save(a, key, n);
    expect(a.drafts.draftsUnsaved()).toBe(true);
    phone.refuse = idb.mirror = reads.refuse = false;
  };

  it.each([
    ['a stored row', X, { [X]: 5 }],
    ['a new row', Y, { [X]: 3, [Y]: 5 }],
  ])('%s: the retry stores it and the line goes', async (_, key, want) => {
    await failed(key, 5);
    await retryA();
    expect(await held()).toEqual({ local: want, idb: want });
    expect(a.drafts.draftsUnsaved()).toBe(false);
  });

  it('still unreadable: nothing is written, the line stays', async () => {
    await failed(X, 5);
    reads.refuse = true;
    await retryA();
    reads.refuse = false;
    expect(await held()).toEqual({ local: { [X]: 3 }, idb: { [X]: 3 } });
    expect(a.drafts.draftsUnsaved()).toBe(true);
  });

  it('another tab typed a newer value: it stays', async () => {
    await failed(X, 5);
    await save(b, X, 12);
    await retryA();
    expect(await held()).toEqual({ local: { [X]: 12 }, idb: { [X]: 12 } });
    expect(a.drafts.draftsUnsaved()).toBe(true);
  });

  it('another tab put it in IndexedDB alone: it stays', async () => {
    await failed(X, 5);
    phone.refuse = true;
    await save(b, X, 12);
    phone.refuse = false;
    await retryA();
    expect(await held()).toEqual({ local: { [X]: 3 }, idb: { [X]: 12 } });
  });

  it.each([X, Y])('another tab removed the row (%s), or typed and removed it: it never comes back', async (key) => {
    await failed(key, 5);
    await save(b, key, 12);
    b.drafts.clearDraft('s1', key);
    await drain(a, b);
    await retryA();
    expect((await held()).idb[key]).toBeUndefined();
    expect((await held()).local[key]).toBeUndefined();
  });

  it('the workout was finished in another tab: nothing is written', async () => {
    await failed(X, 5);
    await b.db.sessions.update('s1', { endedAt: 2 });
    b.drafts.clearSessionDrafts('s1');
    await drain(a, b);
    await retryA();
    expect(await held()).toEqual({ local: {}, idb: {} });
    expect(back.size).toBe(0);
  });
});
