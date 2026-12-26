// The crash screen says the workout is saved only when it is (lib/crashReload.ts).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { everythingSaved, saveAgain } from '../crashReload';

const never = () => new Promise<never>(() => undefined);
const noRun = () => false;

describe('is everything saved', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('yes when the reload check says so and no run is unsaved', async () => {
    expect(await everythingSaved({ safe: async () => true, run: noRun })).toBe(true);
  });

  it('no when a change is only in memory, when a run could not be saved, or when the check breaks', async () => {
    expect(await everythingSaved({ safe: async () => false, run: noRun })).toBe(false);
    expect(await everythingSaved({ safe: async () => true, run: () => true })).toBe(false);
    expect(await everythingSaved({ safe: () => Promise.reject(new Error('broken')), run: noRun })).toBe(false);
  });

  it('a check that never answers counts as not saved once the bound is over, not before', async () => {
    let answer: boolean | null = null;
    void everythingSaved({ safe: never, run: noRun, ms: 1000 }).then((ok) => (answer = ok));
    await vi.advanceTimersByTimeAsync(999);
    expect(answer).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(answer).toBe(false);
  });
});

describe('Try again', () => {
  afterEach(() => void vi.useRealTimers());

  it('writes first, then asks: saved once the retry landed', async () => {
    let stored = false;
    const deps = { safe: async () => stored, run: noRun };
    expect(await everythingSaved(deps)).toBe(false);
    expect(await saveAgain({ ...deps, retry: async () => void (stored = true) })).toBe(true);
  });

  it('still not saved when the retry fails, and a retry that hangs ends at the bound', async () => {
    expect(await saveAgain({ safe: async () => false, run: noRun, retry: () => Promise.reject(new Error('full')) })).toBe(false);
    vi.useFakeTimers();
    const hung = saveAgain({ safe: async () => true, run: noRun, retry: never, ms: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await hung).toBe(false);
  });
});

describe('with the real stores: a row neither localStorage nor IndexedDB took', () => {
  let restore = () => {};
  afterEach(() => restore());

  it('is not called saved, and Try again stores it once storage works', async () => {
    const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const disk = new Map<string, string>();
    let full = true;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => disk.get(k) ?? null,
        setItem: (k: string, v: string) => {
          if (full) throw new Error('quota');
          disk.set(k, v);
        },
        removeItem: (k: string) => void disk.delete(k),
      },
    });
    restore = () => (before ? Object.defineProperty(globalThis, 'localStorage', before) : delete (globalThis as { localStorage?: unknown }).localStorage);
    vi.resetModules();
    const { db } = await import('../../db/schema');
    const { DRAFTS_KEY, saveDraft } = await import('../drafts');
    const crash = await import('../crashReload');
    const put = db.kv.put.bind(db.kv);
    (db.kv as unknown as { put: unknown }).put = () => Promise.reject(new Error('kv'));

    saveDraft('s', 'ex@0', { id: 'a', load: null, reps: 7, rev: 1, submitted: 1 });
    expect(await crash.everythingSaved({ ms: 200 })).toBe(false);
    expect(await crash.saveAgain({ ms: 400 })).toBe(false);

    full = false;
    (db.kv as unknown as { put: unknown }).put = put;
    expect(await crash.saveAgain()).toBe(true);
    expect(disk.get(DRAFTS_KEY)).toContain('"reps":7');
    expect(await crash.everythingSaved()).toBe(true);
  });
});
