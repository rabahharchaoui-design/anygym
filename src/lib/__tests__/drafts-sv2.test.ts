// PLAN SV2 (saving audit item 5): with localStorage unavailable (IndexedDB is the drafts' authority,
// PLAN 2.0k) the durable merge in a Log's own transaction applies only this tab's dirty updates and
// explicit deletions, so a row removed in IndexedDB (logged or cleared in another tab) never comes
// back from this tab's clean cached copy. While localStorage works nothing changes: a clean row only
// localStorage holds (never mirrored) still survives a merge. Two tabs are two module instances on
// one IndexedDB and one phone localStorage, as in drafts-2.0l.test.ts.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Draft } from '../drafts';
import type { Load } from '../../db/types';

const lb = (total: number): Load => ({ kind: 'single', unit: 'lb', total });
const row = (id: string, total: number, rev: number): Draft => ({ id, load: lb(total), reps: 8, rev });

function phone() {
  const disk = new Map<string, string>();
  const ls = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k) };
  return { ls, disk };
}
async function tab() {
  vi.resetModules();
  const drafts = await import('../drafts');
  const { db } = await import('../../db/schema');
  return { drafts, db };
}
const idb = async (db: { kv: { get: (k: string) => Promise<{ value: string | null } | undefined> } }) => {
  const r = await db.kv.get('anygym-drafts');
  return r?.value ? (JSON.parse(r.value) as Record<string, Record<string, Draft>>) : {};
};
type Tab = Awaited<ReturnType<typeof tab>>;
const merge = (T: Tab) => T.db.transaction('rw', T.db.kv, () => T.drafts.draftsDurableMerge()!(T.db.kv));

let p: ReturnType<typeof phone>;
beforeEach(async () => {
  p = phone();
  vi.stubGlobal('localStorage', p.ls);
  const { db } = await tab();
  await db.kv.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('SV2: a removed draft never comes back from a clean cached copy', () => {
  it('localStorage refused (IndexedDB is the authority): a row IndexedDB no longer has stays removed and leaves memory', async () => {
    const B = await tab();
    B.drafts.hydrateDrafts(JSON.stringify({ s: { 'ex@0': row('x', 50, 1) } }));
    expect(B.drafts.sessionDrafts('s').size).toBe(1);
    await B.db.kv.put({ key: 'anygym-drafts', value: null, at: 4 });
    await merge(B);
    expect(await idb(B.db)).toEqual({});
    expect(B.drafts.sessionDrafts('s').size).toBe(0);
  });

  it('no localStorage at all: a removed row stays absent, this tab\'s own new row is written', async () => {
    vi.stubGlobal('localStorage', undefined);
    const B = await tab();
    B.drafts.hydrateDrafts(JSON.stringify({ s: { 'ex@0': row('x', 50, 1) } }));
    expect(B.drafts.sessionDrafts('s').size).toBe(1);
    await B.db.kv.put({ key: 'anygym-drafts', value: JSON.stringify({ s: { 'ex@2': row('z', 99, 1) } }), at: 4 });
    B.drafts.saveDraft('s', 'ex@1', row('y', 20, 1));
    await merge(B);
    const after = (await idb(B.db)).s!;
    expect(Object.keys(after).sort()).toEqual(['ex@1', 'ex@2']);
    expect(B.drafts.sessionDrafts('s').has('ex@0')).toBe(false);
  });

  it('an explicit deletion by this tab reaches IndexedDB', async () => {
    vi.stubGlobal('localStorage', undefined);
    const B = await tab();
    B.drafts.hydrateDrafts(JSON.stringify({ s: { 'ex@0': row('x', 50, 1), 'ex@1': row('y', 20, 1) } }));
    await B.db.kv.put({ key: 'anygym-drafts', value: JSON.stringify({ s: { 'ex@0': row('x', 50, 1), 'ex@1': row('y', 20, 1) } }), at: 4 });
    B.drafts.clearDraft('s', 'ex@0');
    await merge(B);
    expect(Object.keys((await idb(B.db)).s!)).toEqual(['ex@1']);
  });

  it('localStorage works: a clean row only localStorage holds survives the merge', async () => {
    const B = await tab();
    p.disk.set('anygym-drafts', JSON.stringify({ s: { 'ex@0': row('x', 50, 1) } }));
    expect(B.drafts.sessionDrafts('s').size).toBe(1);
    await merge(B);
    expect((await idb(B.db)).s?.['ex@0']?.load?.total).toBe(50);
    expect(B.drafts.sessionDrafts('s').get('ex@0')?.load?.total).toBe(50);
  });

  it('localStorage works: a merge does not hide another tab\'s later localStorage change', async () => {
    const B = await tab();
    const initial = { s: { 'ex@0': row('x', 50, 1) } };
    p.disk.set('anygym-drafts', JSON.stringify(initial));
    B.drafts.sessionDrafts('s');
    await B.db.kv.put({ key: 'anygym-drafts', value: JSON.stringify(initial), at: 1 });
    await merge(B);
    p.disk.set('anygym-drafts', JSON.stringify({ s: { 'ex@0': row('x', 73, 2) } }));
    expect(B.drafts.saveDraft('s', 'ex@1', row('y', 20, 1))).toBe(true);
    expect(B.drafts.sessionDrafts('s').get('ex@0')?.load?.total).toBe(73);
  });
});

describe('SV2: a draft remembers what it held before each edit (its lineage)', () => {
  it('an edit of the same row records the earlier payload; a new row id starts a fresh lineage', async () => {
    const B = await tab();
    const { draftFp } = await import('../setTable');
    B.drafts.saveDraft('s', 'ex@0', row('x', 50, 1));
    B.drafts.saveDraft('s', 'ex@0', row('x', 55, 2));
    B.drafts.saveDraft('s', 'ex@0', row('x', 60, 3));
    expect(B.drafts.loadDraft('s', 'ex@0')!.ancestors).toEqual([draftFp(row('x', 50, 1)), draftFp(row('x', 55, 2))]);
    B.drafts.saveDraft('s', 'ex@0', row('y', 60, 1));
    expect(B.drafts.loadDraft('s', 'ex@0')!.ancestors).toBeUndefined();
  });

  it('a save that does not change the payload adds nothing; the lineage is bounded', async () => {
    const B = await tab();
    B.drafts.saveDraft('s', 'ex@0', row('x', 50, 1));
    B.drafts.saveDraft('s', 'ex@0', row('x', 50, 2));
    expect(B.drafts.loadDraft('s', 'ex@0')!.ancestors).toBeUndefined();
    for (let i = 1; i <= 40; i++) B.drafts.saveDraft('s', 'ex@0', row('x', 50 + i, 2 + i));
    const a = B.drafts.loadDraft('s', 'ex@0')!.ancestors!;
    expect(a.length).toBeLessThanOrEqual(16);
    expect(new Set(a).size).toBe(a.length);
  });
});
