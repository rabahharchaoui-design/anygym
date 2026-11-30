import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { listFinishedRuns } from '../runs';
import { workoutEarned } from '../finishEarned';
import type { Run, RunPoint } from '../types';

async function archive(db: AnyGymDB) {
  const points: RunPoint[] = Array.from({ length: 1000 }, (_, i) => [40, -73, i * 1000, 5]);
  await db.runs.bulkAdd(Array.from({ length: 200 }, (_, i): Run => ({
    id: `run-${i}`, startedAt: i + 1, endedAt: i + 2, type: 'free', movingSec: 999,
    elapsedSec: 999, distanceM: 1000, points, gaps: [], splits: [], city: 'Test city',
  })));
}

async function withArchive(check: (db: AnyGymDB, routePointsRead: () => number) => Promise<void>) {
  const db = new AnyGymDB('codex-tfa-run-summaries');
  await db.delete();
  await db.open();
  try {
    await archive(db);
    let pointsRead = 0;
    db.runs.hook('reading', (row: Run) => { pointsRead += row.points?.length ?? 0; return row; });
    await check(db, () => pointsRead);
  } finally { await db.delete(); }
}

// SPEC 12.11 and 13.1: History lists saved runs; full routes belong to run detail.
// audit-audit-theme-speed-and-memory-20261130.md, MAJOR finding 2.
it.fails('lists a long run archive without loading route point payloads', async () => {
  await withArchive(async (db, routePointsRead) => {
    const rows = await listFinishedRuns(db);
    expect(rows).toHaveLength(200);
    expect(rows[0]).toMatchObject({ id: 'run-199', city: 'Test city' });
    expect(routePointsRead(), 'route points materialized while loading History').toBe(0);
  });
}, 30_000);

// SPEC 17 and 21.1: workout awards use the saved workout and run cities, not route geometry.
// audit-audit-theme-speed-and-memory-20261130.md, MAJOR finding 2.
it.fails('calculates workout awards without loading archived route point payloads', async () => {
  await withArchive(async (db, routePointsRead) => {
    await db.sessions.add({ id: 'workout', gymId: 'gym', startedAt: 1000, endedAt: 2000, imported: false });
    await db.sets.add({ id: 'set', sessionId: 'workout', exerciseId: 'bench', order: 0, kind: 'work', reps: 10,
      load: { kind: 'single', unit: 'lb', total: 50 }, uncertain: false });
    const earned = await workoutEarned('workout', () => 'Bench', 'lb', db);
    expect(earned?.sets).toBe(1);
    expect(routePointsRead(), 'route points materialized while calculating workout awards').toBe(0);
  });
}, 30_000);
