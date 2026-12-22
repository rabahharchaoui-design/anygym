// TF1 decision 12 (the owner, Dec 20): a backup keeps an unfinished run, and a restore brings it back
// so Resume works as after an app restart. Format change additive only (lib/backupRun.ts).
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { exportBackup, restoreMerge, restoreReplace } from '../backup';
import { getActiveRun, readLiveRun, RUN_LIVE_KEY, startRunRow } from '../runs';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { liveRow, liveStep, parseSnapshot, restoreLive, startLive, toSnapshot } from '../../lib/run';
import { DEFAULT_RUN_SETUP } from '../../lib/run/goal';
import { replayGuard, isReplay } from '../../lib/run/replayGuard';
import { appendDiag, deleteDiag, readDiag } from '../runDiag';
import { diagEntry } from '../../lib/run/diag';
import { summarize } from '../../lib/backup';
import type { Run } from '../types';

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-backup-unfinished-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const T0 = 1_700_000_000_000;

/** A run 30 s in: a fix a second, about 3 m apart, as the engine saves it (row and snapshot together). */
function liveRunAt30s() {
  let live = startLive({ id: 'open-run', now: T0, setup: DEFAULT_RUN_SETUP, unit: 'km', autoPause: false });
  for (let i = 0; i <= 30; i++) live = liveStep(live, { type: 'fix', point: { lat: 45.5 + i * 0.000027, lng: -122.6, t: T0 + i * 1000, accuracy: 5, speed: 3 }, now: T0 + i * 1000 });
  return { row: liveRow(live), snapshot: JSON.stringify(toSnapshot(live, T0 + 30_500)) };
}

const finished = (patch: Partial<Run> = {}): Run => ({ id: 'done', startedAt: T0 - 86_400_000, endedAt: T0 - 86_000_000, type: 'free', movingSec: 60, elapsedSec: 70, distanceM: 200, points: [[45.1, -122.3, T0 - 86_400_000, 5]], gaps: [], splits: [], ...patch });

async function backupMidRun() {
  await db.runs.put(finished());
  const { row, snapshot } = liveRunAt30s();
  await startRunRow(row, snapshot, db);
  const file = serializeBackup(await exportBackup(db, T0 + 31_000, null));
  const parsed = parseBackup(file);
  if (!parsed.ok) throw new Error(parsed.error);
  return { row, snapshot, file, backup: parsed.backup };
}

async function wipe() {
  await db.runs.clear();
  await db.kv.delete(RUN_LIVE_KEY);
}

describe('a backup keeps an unfinished run (TF1 decision 12)', () => {
  it('the file carries the run with every recorded point and its saved state', async () => {
    const { row, snapshot, backup } = await backupMidRun();
    const open = backup.tables.runs.find((r) => r.id === 'open-run')!;
    expect(open.endedAt).toBeUndefined();
    expect(open.points).toEqual(row.points);
    expect(open.points.length).toBeGreaterThan(20);
    expect(backup.runLive).toEqual({ runId: 'open-run', snapshot });
  });

  it('Replace brings it back as the run in progress; Resume rebuilds it exactly as after a restart', async () => {
    const { row, snapshot, backup } = await backupMidRun();
    // What a restart on the old phone would give.
    const restart = restoreLive(row, parseSnapshot(snapshot, row.id), { unit: 'km', autoPause: false }, T0 + 40_000);
    await wipe();
    const result = await restoreReplace(backup, db, null);
    expect(result.run).toBe(true);
    const found = await readLiveRun(db);
    expect(found?.row).toEqual(row);
    expect(found?.row.endedAt).toBeUndefined();
    expect(found?.snapshot).toBe(snapshot);
    const resumed = restoreLive(found!.row, parseSnapshot(found!.snapshot, found!.row.id), { unit: 'km', autoPause: false }, T0 + 40_000);
    expect(resumed).toEqual(restart);
    expect(resumed.closed).toBe(true);
    // The Resume replay guard stands on the restored dot: the phone's old position handed back is not new.
    const guard = replayGuard(null, resumed.here);
    expect(isReplay(guard, resumed.here!)).toBe(true);
    // The finished run is there once.
    expect((await db.runs.toArray()).map((r) => r.id).sort()).toEqual(['done', 'open-run']);
  });

  it('Merge adds it when this phone does not have it, once, and keeps the workouts message as it was', async () => {
    const { row, snapshot, backup } = await backupMidRun();
    await wipe();
    await db.runs.put(finished());
    const result = await restoreMerge(backup, db, null);
    expect(result).toEqual({ workouts: 0, sets: 0, run: true });
    expect((await getActiveRun(db))?.id).toBe(row.id);
    expect((await db.kv.get(RUN_LIVE_KEY))?.value).toBe(snapshot);
    expect(await db.runs.count()).toBe(2);
    // Merged again: nothing new, no second copy.
    await db.kv.delete(RUN_LIVE_KEY);
    await db.runs.update(row.id, { endedAt: T0 + 60_000 }); // finished here meanwhile
    const again = await restoreMerge(backup, db, null);
    expect(again.run).toBeUndefined();
    expect(await db.runs.count()).toBe(2);
    expect((await db.runs.get(row.id))?.endedAt).toBe(T0 + 60_000);
    expect(await db.kv.get(RUN_LIVE_KEY)).toBeUndefined();
  });

  it('a run finished here is never brought back as unfinished, and a run in progress here refuses the restore', async () => {
    const { row, backup } = await backupMidRun();
    await db.runs.update(row.id, { endedAt: T0 + 60_000 });
    await db.kv.delete(RUN_LIVE_KEY);
    await restoreMerge(backup, db, null);
    expect((await db.runs.get(row.id))?.endedAt).toBe(T0 + 60_000);
    expect(await getActiveRun(db)).toBeUndefined();
    // A run going on this phone: both refused, the run stays as it is.
    await startRunRow({ ...finished({ id: 'here', startedAt: T0 + 100_000 }), endedAt: undefined }, '{"v":1}', db);
    await expect(restoreMerge(backup, db, null)).rejects.toThrow('Finish your run first');
    await expect(restoreReplace(backup, db, null)).rejects.toThrow('Finish your run first');
    expect((await getActiveRun(db))?.id).toBe('here');
    expect((await db.kv.get(RUN_LIVE_KEY))?.value).toBe('{"v":1}');
  });

  it('an older file (no runLive) still restores: the run comes back and Resume replays its track', async () => {
    const { row, file } = await backupMidRun();
    const old = JSON.parse(file) as Record<string, unknown>;
    delete old.runLive;
    const parsed = parseBackup(JSON.stringify(old));
    if (!parsed.ok) throw new Error(parsed.error);
    await wipe();
    await db.kv.put({ key: RUN_LIVE_KEY, value: 'stale', at: 1 } as never);
    await restoreReplace(parsed.backup, db, null);
    const found = await readLiveRun(db);
    expect(found?.row.id).toBe(row.id);
    expect(found?.snapshot).toBeNull();
    const resumed = restoreLive(found!.row, parseSnapshot(found!.snapshot, row.id), { unit: 'km', autoPause: false });
    expect(resumed.closed).toBe(true);
    expect(resumed.points.length).toBeGreaterThanOrEqual(row.points.length);
  });

  it('only the newest open run comes back; a file whose runLive names another run is refused', async () => {
    const { file } = await backupMidRun();
    const raw = JSON.parse(file) as { tables: { runs: Run[] }; runLive: { runId: string; snapshot: string } };
    raw.tables.runs.push({ ...finished({ id: 'older-open', startedAt: T0 - 5000 }), endedAt: undefined });
    const parsed = parseBackup(JSON.stringify(raw));
    if (!parsed.ok) throw new Error(parsed.error);
    await wipe();
    await restoreReplace(parsed.backup, db, null);
    expect((await db.runs.toArray()).map((r) => r.id).sort()).toEqual(['done', 'open-run']);
    expect(parseBackup(JSON.stringify({ ...raw, runLive: { ...raw.runLive, runId: 'done' } }))).toMatchObject({ ok: false });
    expect(parseBackup(JSON.stringify({ ...raw, runLive: 'text' }))).toMatchObject({ ok: false });
  });

  it('Replace with two open runs in the file: the older one is not written, and its GPS diagnostics go too (bug 81)', async () => {
    const { file } = await backupMidRun();
    const raw = JSON.parse(file) as { tables: { runs: Run[] } };
    raw.tables.runs.push({ ...finished({ id: 'older-open', startedAt: T0 - 5000 }), endedAt: undefined });
    const parsed = parseBackup(JSON.stringify(raw));
    if (!parsed.ok) throw new Error(parsed.error);
    expect(summarize(parsed.backup).unfinishedRun).toBe(true);
    // This phone has the older open run's diagnostics (and the newer one's).
    const fix = diagEntry(T0, T0, { lat: 45.5, lng: -122.6, stamp: T0, accuracy: 5, speed: null }, 'kept', null);
    await appendDiag({ runId: 'older-open', seq: 0, startedAt: T0 - 5000, entries: [fix] });
    await appendDiag({ runId: 'open-run', seq: 0, startedAt: T0, entries: [fix] });
    await db.runs.put({ ...finished({ id: 'older-open', startedAt: T0 - 5000 }) });
    await db.kv.delete(RUN_LIVE_KEY);
    await db.runs.update('open-run', { endedAt: T0 + 60_000 });
    try {
      await restoreReplace(parsed.backup, db, null);
      expect((await db.runs.toArray()).map((r) => r.id).sort()).toEqual(['done', 'open-run']);
      expect(await readDiag('older-open')).toEqual([]);
      expect(await readDiag('open-run')).toEqual([fix]);
    } finally {
      await deleteDiag('older-open');
      await deleteDiag('open-run');
    }
  });
});
