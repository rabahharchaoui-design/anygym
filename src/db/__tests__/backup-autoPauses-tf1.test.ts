// TF1 DECISION Dec 11: a run's saved auto pauses (Run.autoPauses, additive, not indexed) go out in a
// backup and come back exactly; an older backup without them restores exactly as it was. A run in
// progress restored after the app closed keeps them.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { exportBackup, restoreMerge, restoreReplace } from '../backup';
import { parseBackup, serializeBackup, type Backup } from '../../lib/backup';
import { restoreLive } from '../../lib/run/snapshot';
import type { Run } from '../types';

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-backup-autopause-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const run = (patch: Partial<Run> = {}): Run => ({
  id: 'r1',
  startedAt: 1000,
  endedAt: 9000,
  type: 'free',
  movingSec: 6,
  elapsedSec: 8,
  distanceM: 200,
  points: [[45.1, -122.3, 1000, 5], [45.1005, -122.3, 3000, 5], [45.101, -122.3, 9000, 5]],
  gaps: [],
  splits: [],
  ...patch,
});

/** The file as the restore reads it (strict checks included). */
function parsed(text: string): Backup {
  const r = parseBackup(text);
  if (!r.ok) throw new Error(r.error);
  return r.backup;
}

describe('Run.autoPauses in a backup', () => {
  it('goes out and comes back exactly (Replace and Merge)', async () => {
    const saved = run({ autoPauses: [[3000, 9000]] });
    await db.runs.put(saved);
    const backup = await exportBackup(db, 1);
    expect(backup.tables.runs[0]!.autoPauses).toEqual([[3000, 9000]]);
    const text = parsed(serializeBackup(backup));
    await db.runs.clear();
    await restoreReplace(text, db);
    expect(await db.runs.get('r1')).toEqual(saved);
    await db.runs.clear();
    await restoreMerge(text, db);
    expect(await db.runs.get('r1')).toEqual(saved);
  });

  it('an older backup with no autoPauses restores exactly, with no field added', async () => {
    const old = run();
    await db.runs.put(old);
    const text = parsed(serializeBackup(await exportBackup(db, 1)));
    await db.runs.clear();
    await restoreReplace(text, db);
    const back = await db.runs.get('r1');
    expect(back).toEqual(old);
    expect(back && 'autoPauses' in back).toBe(false);
  });

  it('a backup whose autoPauses is not a list of pairs is refused', async () => {
    await db.runs.put(run({ autoPauses: [[3000, 9000]] }));
    const raw = JSON.parse(serializeBackup(await exportBackup(db, 1)));
    raw.tables.runs[0].autoPauses = [[3000]];
    expect(parseBackup(JSON.stringify(raw)).ok).toBe(false);
  });
});

describe('a run in progress brought back keeps its auto pauses', () => {
  it('with the list, and without it for an older row', () => {
    const fallback = { unit: 'km' as const, autoPause: true };
    const open = run({ endedAt: undefined, autoPauses: [[3000, 9000]] });
    expect(restoreLive(open, null, fallback).autoPauses).toEqual([[3000, 9000]]);
    expect(restoreLive(run({ endedAt: undefined }), null, fallback).autoPauses).toBeUndefined();
  });
});
