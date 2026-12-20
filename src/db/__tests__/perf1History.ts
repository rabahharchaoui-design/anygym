// PLAN PERF1: a seeded history of 200 workouts for the read equivalence tests: warm ups, drops, unsure
// and empty sets, imported and Quick workouts, two gyms, ids out of logged order, an orphan set.
import type { Load, Session, WorkoutSet } from '../types';

export const LIFTS = ['barbell-back-squat', 'barbell-incline-bench-press', 'barbell-bench-press', 'dumbbell-bicep-curl', 'pull-up', 'plank', 'treadmill-run'];
const KINDS = ['work', 'work', 'work', 'warmup', 'drop'] as const;
const DAY = 86_400_000;

/** A small seeded random walk, so the history is the same every run. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function history(): { sessions: Session[]; sets: WorkoutSet[] } {
  const r = rng(1218);
  const sessions: Session[] = [];
  const sets: WorkoutSet[] = [];
  const t0 = Date.UTC(2026, 0, 1);
  for (let i = 0; i < 200; i++) {
    const imported = i % 17 === 0;
    const quick = i % 5 === 0;
    const startedAt = imported ? 1000 + i : t0 + i * DAY + Math.floor(r() * 3_600_000);
    sessions.push({
      id: `w${String(i).padStart(3, '0')}`,
      gymId: i % 3 ? 'g1' : 'g2',
      startedAt,
      // One in 40 is still going (never in History); the rest finished.
      ...(imported || i % 40 !== 39 ? { endedAt: startedAt + 3_600_000 } : {}),
      imported,
      ...(imported ? { importSeq: i, note: `File workout ${i}` } : {}),
      ...(quick ? { quickStyle: 'fresh', exerciseIds: [LIFTS[i % LIFTS.length]!] } : { planId: 'five-day-split', dayId: 'd1' }),
    });
    const n = i % 23 === 0 ? 0 : 1 + Math.floor(r() * 18);
    for (let k = 0; k < n; k++) {
      // Ids not in logged order, so the order sort is really tested.
      sets.push({
        id: `s${String(i).padStart(3, '0')}-${String(97 - k).padStart(2, '0')}`,
        sessionId: `w${String(i).padStart(3, '0')}`,
        exerciseId: LIFTS[Math.floor(r() * LIFTS.length)]!,
        order: Math.floor(r() * 6),
        kind: KINDS[Math.floor(r() * KINDS.length)]!,
        uncertain: imported ? r() < 0.5 : r() < 0.05,
        ...(r() < 0.9 ? { reps: 1 + Math.floor(r() * 12) } : {}),
        ...(r() < 0.1 ? { seconds: 30 } : {}),
        load: loadOf(LIFTS[Math.floor(r() * LIFTS.length)]!, i, r),
      } as WorkoutSet);
    }
  }
  // Sets of a workout that no longer exists (deleted with its workout's Undo window gone).
  sets.push({ id: 'orphan-1', sessionId: 'gone', exerciseId: 'barbell-back-squat', order: 0, kind: 'work', uncertain: false, reps: 5 } as WorkoutSet);
  return { sessions, sets };
}


/** A plausible load: a bar with its own plates, dumbbells or a stack, growing over the history. */
function loadOf(lift: string, i: number, r: () => number): Load {
  const step = 5 * Math.floor(i / 20);
  if (lift.startsWith('barbell')) return { kind: 'barbell', unit: 'lb', total: 95 + 2 * step, barWeight: 45, ...(r() < 0.3 ? {} : { barId: 'olympic' }), perSide: [25 + step] } as Load;
  if (lift.startsWith('dumbbell')) return { kind: 'dumbbell_each', unit: 'lb', total: 20 + step } as Load;
  return { kind: 'stack', unit: 'lb', total: 50 + step } as Load;
}
