import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Draft } from '../../lib/drafts';
import type { Load } from '../types';

const load: Load = { kind: 'single', unit: 'lb', total: 53 };
const submitted: Draft = { id: 'failed-log', load, reps: 19, type: 'normal', rev: 1, submitted: 1, op: 'op-1' };

async function modules() {
  return {
    ...(await import('../schema')),
    ...(await import('../workouts')),
    ...(await import('../tombstones')),
    ...(await import('../../lib/drafts')),
    ...(await import('../../lib/durable')),
    ...(await import('../../screens/workout/rowLog')),
    ...(await import('../../lib/setTable')),
    ...(await import('../../hooks/discardWorkout')),
  };
}

async function restart() {
  vi.resetModules();
  const m = await modules();
  await m.restoreMirrors(null, m.db, { [m.DRAFTS_KEY]: (v: string | null) => m.hydrateDrafts(v) });
  return m;
}

beforeEach(async () => {
  vi.resetModules();
  const { db } = await import('../schema');
  await Promise.all(db.tables.map((t) => t.clear()));
});
afterEach(async () => {
  const { db } = await import('../schema');
  db.close();
});

// SPEC 0, 13.1 and 13.3; PLAN SV3, saving audit finding 4.
describe('Discard and Undo preserve pending input', () => {
  // Known bug (PLAN SV3): Discard does not refuse when a failed submission lives only in the durable draft mirror; kept as an expected failure until fixed.
  it.fails('refuses Discard when a failed submission survives only in the durable draft mirror', async () => {
    let m = await modules();
    expect(globalThis.localStorage).toBeUndefined();
    const session = await m.startWorkout('g', m.db, 1000);
    m.saveDraft(session.id, m.rowKey('lift', 0), submitted);
    await vi.waitFor(async () => expect(JSON.parse((await m.db.kv.get(m.DRAFTS_KEY))?.value ?? '{}')[session.id]?.[m.rowKey('lift', 0)]).toEqual(submitted));
    const fail = () => { throw new Error('synthetic journal failure'); };
    m.db.journal.hook('creating', fail);
    try { expect(await m.submitRow(session.id, 'lift', submitted)).toBe(false); }
    finally { m.db.journal.hook('creating').unsubscribe(fail); }
    expect(await m.db.journal.count()).toBe(0);
    expect(await m.db.sets.count()).toBe(0);
    m = await restart();
    expect(m.rowsOf(session.id, 'lift')).toEqual([submitted]);
    expect(await m.discardWorkout(session.id)).toBeNull();
    expect(await m.db.sessions.get(session.id)).toMatchObject({ id: session.id });
  });

  // Known bug (PLAN SV3): Undo reports success even when restoring the draft cannot commit; kept as an expected failure until fixed.
  it.fails('does not report Undo success if restoring the draft cannot commit', async () => {
    let m = await modules();
    expect(globalThis.localStorage).toBeUndefined();
    const session = await m.startWorkout('g', m.db, 1000);
    const pick: Draft = { id: 'pick', load, reps: 8, rev: 1 };
    m.saveDraft(session.id, m.rowKey('lift', 0), pick);
    await vi.waitFor(async () => expect(JSON.parse((await m.db.kv.get(m.DRAFTS_KEY))?.value ?? '{}')[session.id]).toBeDefined());
    const discarded = await m.discardWorkout(session.id);
    expect(discarded).not.toBeNull();
    await vi.waitFor(async () => expect(JSON.parse((await m.db.kv.get(m.DRAFTS_KEY))?.value ?? '{}')[session.id]).toBeUndefined());
    let failures = 0;
    const fail = () => { failures++; throw new Error('synthetic draft restore failure'); };
    m.db.kv.hook('updating', fail);
    let success: boolean | undefined;
    try {
      success = await discarded!.undo().catch(() => false);
      await vi.waitFor(() => expect(failures).toBeGreaterThan(0));
    } finally { m.db.kv.hook('updating').unsubscribe(fail); }
    m = await restart();
    // A successful Undo must survive an immediate app kill, including its pending row.
    if (success) expect(m.rowsOf(session.id, 'lift')).toEqual([pick]);
    else expect(await m.db.sessions.get(session.id)).toBeUndefined();
  });
});

// SPEC 0 and 13.1; PLAN SV3, saving audit finding 7: the later correction wins.
describe('stale Keep deleted after a restored set is corrected', () => {
  // Known bug (PLAN SV3): a stale Keep deletes a restored set after a later edit; kept as an expected failure until fixed.
  it.fails.each(['values', 'type'] as const)('preserves a later %s edit', async (edit) => {
    const m = await modules();
    const session = await m.startWorkout('g', m.db, 1000);
    await m.logSet({ id: 'set', sessionId: session.id, exerciseId: 'lift', reps: 10, load }, m.db);
    const deleted = (await m.deleteSetToken('set', m.db))!;
    await m.undoDelete('set', m.db, deleted.token);
    const corrected = edit === 'values'
      ? await m.updateSet('set', { reps: 17, load: { ...load, total: 70 } }, m.db)
      : await m.updateSetType('set', 'work', true, m.db);
    await m.cancelUndo('set', m.db, session.id, deleted.token, true);
    expect(await m.db.sets.get('set')).toEqual(corrected);
  });
});
