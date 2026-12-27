// Typed values that no store holds are told for as long as that is so, and are written again on their
// own (lib/draftUnsaved.ts). Faults are injected into the phone's localStorage and into the drafts'
// IndexedDB copy. On the code before this, the one warning was used up by the first refusal of either
// store, so a later loss of both was silent.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRAFTS, freshPhone, lb, refusePuts, tab, type Phone, type Tab } from '../../screens/workout/__tests__/twoContexts';

const KEY = 'ex@0';
const typed = (reps: number) => ({ id: 'a', load: lb(100), reps });

let t: Tab;
let phone: Phone;
let idb: ReturnType<typeof refusePuts>;
let told: boolean[];
let heard: Map<string, Set<() => void>>;

/** Lets IndexedDB answer (its own steps run on setImmediate, which stays real under the fake clock). */
const settle = async () => {
  for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
};
const both = (refuse: boolean) => void (phone.refuse = idb.mirror = refuse);
const save = async (reps: number) => {
  t.drafts.saveDraft('s', KEY, typed(reps));
  await settle();
};
const wait = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const stored = async () => ({ local: phone.getItem(DRAFTS), idb: (await t.db.kv.get(DRAFTS))?.value ?? null });

beforeEach(async () => {
  t = await tab();
  phone = await freshPhone(t);
  await t.db.sessions.put({ id: 's', gymId: 'g', startedAt: 1, imported: false, exerciseIds: [] });
  idb = refusePuts();
  heard = new Map();
  vi.stubGlobal('addEventListener', (type: string, fn: () => void) => void heard.set(type, (heard.get(type) ?? new Set()).add(fn)));
  vi.stubGlobal('removeEventListener', (type: string, fn: () => void) => void heard.get(type)?.delete(fn));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  told = [];
  const drafts = t.drafts;
  drafts.onDraftsUnsaved(() => told.push(drafts.draftsUnsaved()));
});
afterEach(() => {
  t.drafts.clearSessionDrafts('s');
  vi.useRealTimers();
  idb.restore();
  vi.unstubAllGlobals();
});

describe('drafts no store holds', () => {
  it('both stores refuse: told; a write that lands clears it; a later loss of both is told again', async () => {
    both(true);
    await save(5);
    expect(told).toEqual([true]);
    await save(6);
    expect(told).toEqual([true]); // still the same one warning
    both(false);
    await save(7);
    expect(told).toEqual([true, false]);
    both(true);
    await save(8);
    expect(told).toEqual([true, false, true]);
  });

  it('localStorage alone refuses: not told, and the value comes back after a restart', async () => {
    phone.refuse = true;
    await save(5);
    await save(6);
    expect(told).toEqual([]);
    expect((await stored()).idb).toContain('"reps":6');
    await restart();
    expect(t.drafts.loadDraft('s', KEY)?.reps).toBe(6);
  });

  it('IndexedDB alone refuses: not told, and the value comes back after a restart', async () => {
    idb.mirror = true;
    await save(5);
    expect(told).toEqual([]);
    await restart();
    expect(t.drafts.loadDraft('s', KEY)?.reps).toBe(5);
  });

  it('tried again on its own with growing waits, never a tight loop; the first that lands clears it', async () => {
    both(true);
    const tries = vi.spyOn(phone, 'setItem');
    await save(5);
    const before = tries.mock.calls.length;
    await wait(60_000);
    const tried = tries.mock.calls.length - before;
    expect(tried).toBeGreaterThanOrEqual(3);
    expect(tried).toBeLessThanOrEqual(5);
    expect(told).toEqual([true]);
    both(false);
    await wait(60_000);
    expect(told).toEqual([true, false]);
    expect((await stored()).local).toContain('"reps":5');
    expect((await stored()).idb).toContain('"reps":5');
    // Nothing is left running once it is stored.
    const after = tries.mock.calls.length;
    await wait(300_000);
    expect(tries.mock.calls.length).toBe(after);
    expect([...heard.values()].every((s) => s.size === 0)).toBe(true);
  });

  it.each(['pageshow', 'online'])('tried again at once on %s, once for events that come together', async (type) => {
    both(true);
    await save(5);
    both(false);
    const tries = vi.spyOn(phone, 'setItem');
    for (const fn of [...heard.get(type)!, ...heard.get('pageshow')!]) fn();
    await settle();
    expect(told).toEqual([true, false]);
    expect(tries.mock.calls.filter(([k]) => k === DRAFTS).length).toBeLessThanOrEqual(2); // its own write and IndexedDB's hand back
  });

  it('a write that never answers is told after the first wait', async () => {
    phone.refuse = true;
    const real = t.db.transaction;
    t.db.transaction = (() => new Promise(() => undefined)) as unknown as typeof real;
    await save(5);
    expect(told).toEqual([]);
    await wait(2_000);
    expect(told).toEqual([true]);
    t.db.transaction = real;
    phone.refuse = false;
    // What the stores held then is not known, so no retry writes; the lifter's next change does.
    await wait(60_000);
    expect(await stored()).toEqual({ local: null, idb: null });
    expect(told).toEqual([true]);
    await save(6);
    expect(told).toEqual([true, false]);
  });

  it('a cleared row that is not stored yet loses nothing: not told; the finished workout clears the warning', async () => {
    await save(5);
    both(true);
    t.drafts.clearDraft('s', KEY);
    await settle();
    expect(told).toEqual([]);
    await save(6);
    expect(told).toEqual([true]);
    t.drafts.clearSessionDrafts('s');
    expect(told).toEqual([true, false]);
  });
});

/** The app closed and opened again on the same phone, as main.tsx does it. */
async function restart() {
  vi.useRealTimers();
  t = await tab();
  const { restoreMirrors } = await import('../durable');
  await restoreMirrors(phone, t.db, { [DRAFTS]: (v) => t.drafts.hydrateDrafts(v) });
}
