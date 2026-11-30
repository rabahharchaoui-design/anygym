import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { workoutWins } from '../history';
import type { Session, WorkoutSet } from '../types';

// SPEC 6 and 23.3: live records stay responsive as real lift history grows.
// audit-audit-theme-speed-and-memory-20261130.md, MAJOR finding 1.
it.fails('checks a new record with work proportional to 500 past sessions', async () => {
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
