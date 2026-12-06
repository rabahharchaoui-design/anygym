import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import { exportBackup, restoreReplace } from '../backup';
import { AnyGymDB } from '../schema';
import { appendDiag, deleteDiag, readDiag } from '../runDiag';
import { diagEntry } from '../../lib/run/diag';

const db = new AnyGymDB('codex-tfa-replace-run-diagnostics');
const runId = 'codex-tfa-replaced-run';

afterEach(async () => {
  await deleteDiag(runId);
  await db.delete();
});

// audit-audit-theme-security-and-privacy-20261203.md, finding 1; SPEC 9.2 and 12:
// Replace removes the old run and its phone-only coordinates, including diagnostics.
it.fails('Replace removes GPS diagnostics for a run absent from the backup', async () => {
  const backup = await exportBackup(db, 1, null);
  const point = [45.1, -122.3, 2, 5] as const;
  await db.runs.add({ id: runId, startedAt: 1, endedAt: 3, type: 'easy', movingSec: 2, elapsedSec: 2, distanceM: 1, points: [[...point]], gaps: [], splits: [] });
  const fix = diagEntry(1, 2, { lat: point[0], lng: point[1], stamp: 2, accuracy: 5, speed: null }, 'kept', null);
  await appendDiag({ runId, seq: 0, startedAt: 1, entries: [fix] });
  expect(await readDiag(runId)).toEqual([fix]);

  await restoreReplace(backup, db, null);

  expect(await db.runs.get(runId)).toBeUndefined();
  expect(await readDiag(runId)).toEqual([]);
});
