import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { getPastSessions, workoutWins } from '../history';
import type { Session, WorkoutSet } from '../types';

// SPEC 6 and 23.3: live records stay responsive as real lift history grows.
// audit-audit-theme-speed-and-memory-20261130.md, MAJOR finding 1.
it('checks a new record with work proportional to 500 past sessions', async () => {
  const db = new AnyGymDB('codex-tfa-record-scaling');
  await db.delete();
  await db.open();
  try {
    const sessions: Session[] = [];
    const sets: WorkoutSet[] = [];
    for (let i = 0; i < 501; i++) {
      const id = `session-${i}`;
      sessions.push({ id, gymId: 'gym', startedAt: i + 1, ...(i < 500 ? { endedAt: i + 2 } : {}), imported: false });
      for (let j = 0; j < (i < 500 ? 4 : 1); j++) {
        sets.push({ id: `${id}-${j}`, sessionId: id, exerciseId: 'bench', order: j, kind: 'work', reps: i === 500 ? 11 : 10,
          load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45], barId: 'olympic' }, uncertain: false });
      }
    }
    await db.sessions.bulkAdd(sessions);
    await db.sets.bulkAdd(sets);
    let sessionIdReads = 0;
    const countReads = (row: WorkoutSet) => {
      const id = row.sessionId;
      Object.defineProperty(row, 'sessionId', { enumerable: true, configurable: true, get() { sessionIdReads++; return id; } });
      return row;
    };
    db.sets.hook('reading', countReads);
    const result = await workoutWins('session-500', () => 'Bench', db);
    expect(result.records.length).toBeGreaterThan(0);
    // A generous linear-work ceiling catches the per-session full scan without clock-dependent timing.
    expect(sessionIdReads, 'historical set session IDs read for the live record check').toBeLessThan(20_000);
  } finally { await db.delete(); }
}, 30_000);

// Compare the grouped read with the previous per-session filtering on a mixed, seeded history.
it('keeps the same past sessions and set order as the previous read', async () => {
  const db = new AnyGymDB('codex-tfa-record-parity');
  await db.delete();
  await db.open();
  try {
    const sessions: Session[] = [
      { id: 'old', gymId: 'a', startedAt: 1, endedAt: 2, imported: false },
      { id: 'imported', gymId: 'b', startedAt: 3, imported: true },
      { id: 'open', gymId: 'a', startedAt: 4, imported: false },
      { id: 'new', gymId: 'b', startedAt: 5, endedAt: 6, imported: false },
    ];
    const load = { kind: 'single' as const, unit: 'lb' as const, total: 50 };
    const sets: WorkoutSet[] = [
      { id: 'old-2', sessionId: 'old', exerciseId: 'bench', order: 2, kind: 'work', reps: 8, load, uncertain: false },
      { id: 'old-0', sessionId: 'old', exerciseId: 'bench', order: 0, kind: 'work', reps: 10, load, uncertain: false },
      { id: 'imported', sessionId: 'imported', exerciseId: 'bench', order: 0, kind: 'work', reps: 9, load, uncertain: false },
      { id: 'open', sessionId: 'open', exerciseId: 'bench', order: 0, kind: 'work', reps: 12, load, uncertain: false },
      { id: 'new', sessionId: 'new', exerciseId: 'bench', order: 0, kind: 'work', reps: 11, load, uncertain: false },
      { id: 'warm', sessionId: 'new', exerciseId: 'bench', order: 1, kind: 'warmup', reps: 5, load, uncertain: false },
      { id: 'uncertain', sessionId: 'new', exerciseId: 'bench', order: 2, kind: 'work', reps: 6, load, uncertain: true },
    ];
    await db.sessions.bulkAdd(sessions);
    await db.sets.bulkAdd(sets);
    const usable = sets.filter((s) => s.kind === 'work' && !s.uncertain && s.load);
    const previous = sessions.filter((s) => (s.endedAt !== undefined || s.imported) && usable.some((x) => x.sessionId === s.id))
      .sort((a, b) => b.startedAt - a.startedAt).map((s) => {
        const own = usable.filter((x) => x.sessionId === s.id).sort((a, b) => a.order - b.order);
        return { date: s.startedAt, gymId: s.gymId, unit: own[0]!.load!.unit,
          sets: own.map((x) => ({ kind: x.kind, load: x.load, ...(x.reps !== undefined ? { reps: x.reps } : {}) })) };
      });
    expect(await getPastSessions('bench', 'a', 'single', 100, { db })).toEqual(previous);
  } finally { await db.delete(); }
});
