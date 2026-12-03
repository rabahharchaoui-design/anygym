import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { startPlanDay, startWorkout } from '../workoutStart';

let db: AnyGymDB;
let full: boolean;
let attempts: number;
beforeEach(async () => {
  db = new AnyGymDB(`quota-${crypto.randomUUID()}`);
  await db.open();
  full = true;
  attempts = 0;
  vi.stubGlobal('caches', { delete: vi.fn(async (name: string) => {
    if (name === 'exercise-photos') { full = false; return true; }
    return false;
  }) });
});
afterEach(async () => { vi.unstubAllGlobals(); await db.delete(); });

function quotaOnCreate() {
  const fail = () => {
    attempts++;
    if (full) throw new DOMException('Synthetic phone storage full', 'QuotaExceededError');
  };
  db.sessions.hook('creating', fail);
  return () => db.sessions.hook('creating').unsubscribe(fail);
}

// SPEC 0 and 13.1; Grok pwa audit 1203-0652 MAJOR 2: starting a workout must free photos and retry.
it.fails.each(['today', 'plan day'] as const)('starts %s when the photo cache occupies the last free space', async (kind) => {
  const unhook = quotaOnCreate();
  try {
    const session = kind === 'today'
      ? await startWorkout('gym', db, 1000)
      : await startPlanDay('gym', 'five-day-split', 0, db, 1000);
    expect(await db.sessions.get(session.id)).toEqual(session);
    expect(caches.delete).toHaveBeenCalledWith('exercise-photos');
    expect(attempts).toBe(2);
  } finally { unhook(); }
});

