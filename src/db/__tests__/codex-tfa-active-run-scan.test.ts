import 'fake-indexeddb/auto';
import { expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { getActiveRun, saveLiveRun, startRunRow } from '../runs';
import type { Run, RunPoint } from '../types';

// SPEC 12.11: the active run is saved every few seconds and remains available across tabs.
// audit-audit-theme-speed-and-memory-20261130b.md finding 1: the lookup must not read finished routes.
// Fixed in fix-bugs-1211b (db/runs.ts getActiveRun reads the newest run first).
it('finds the active run across repeated saves without loading finished routes', async () => {
  const db = new AnyGymDB('codex-tfa-active-run-scan');
  await db.open();
  try {
    const points: RunPoint[] = Array.from({ length: 3600 }, (_, i) => [1, 2, i, 5]);
    const base: Run = { id: 'active', startedAt: 1000, type: 'free', movingSec: 0, elapsedSec: 0, distanceM: 0, points: [], gaps: [], splits: [] };
    await db.runs.bulkPut(Array.from({ length: 200 }, (_, i) => ({ ...base, id: `finished-${i}`, startedAt: i, endedAt: i + 1, points })));
    await startRunRow(base, 'snapshot', db);

    let finishedRead = 0;
    const filter = db.runs.filter.bind(db.runs);
    vi.spyOn(db.runs, 'filter').mockImplementation((predicate) => filter((row) => {
      if (row.endedAt !== undefined) finishedRead++;
      return predicate(row);
    }));
    for (let i = 0; i < 3; i++) {
      await saveLiveRun({ ...base, elapsedSec: i * 5 }, `snapshot-${i}`, db);
      expect((await getActiveRun(db))?.id).toBe('active');
    }
    expect(finishedRead, 'active detection must not scan finished route records through the table filter').toBe(0);
  } finally {
    await db.delete();
  }
});
