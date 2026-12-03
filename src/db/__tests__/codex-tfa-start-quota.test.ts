import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AnyGymDB } from '../schema';
import { planById } from '../../data/plans';
import { startBuilt } from '../quick';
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

// SPEC 0 and 13.1; Grok pwa audit 1203-0652 MAJOR 2 (PLAN R9 1): starting a workout must free photos and retry.
it.each(['today', 'plan day', 'quick', 'quick plan day'] as const)('starts %s when the photo cache occupies the last free space', async (kind) => {
  const unhook = quotaOnCreate();
  try {
    const session = kind === 'today'
      ? await startWorkout('gym', db, 1000)
      : kind === 'plan day' ? await startPlanDay('gym', 'five-day-split', 0, db, 1000)
      : await startBuilt('gym', kind === 'quick' ? { id: 'fresh', items: [] } : { items: [], plan: { planId: 'five-day-split', dayIndex: 0, weekIndex: 0, day: planById('five-day-split')!.days[0]!, trim: null } }, 30, db, 1000);
    expect(await db.sessions.get(session.id)).toEqual(session);
    expect(caches.delete).toHaveBeenCalledWith('exercise-photos');
    expect(attempts).toBe(2);
  } finally { unhook(); }
});


it('still full after freeing the photos: Start fails and no workout is shown as started', async () => {
  const fail = () => { attempts++; throw new DOMException('Synthetic phone storage full', 'QuotaExceededError'); };
  db.sessions.hook('creating', fail);
  try {
    await expect(startWorkout('gym', db, 1000)).rejects.toMatchObject({ name: expect.stringMatching(/Quota/) });
    expect(attempts).toBe(2);
    expect(await db.sessions.count()).toBe(0);
  } finally { db.sessions.hook('creating').unsubscribe(fail); }
});
