// Open bug Dec 13 (Grok pwa audit 1212-1754, MINOR): from Today, Preview then Start on a full phone. The
// free-room retry ran inside startPreviewedDay's already failed transaction, so the first Start tap
// failed ("Could not start the workout. Try again."). Now the whole start is retried as a fresh
// transaction after the picture cache is freed; still full, nothing is started.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '../../../db/schema';
import { getActiveSession } from '../../../db/workouts';
import { PLANS } from '../../../data/plans';
import { startPreviewedDay } from '../startPreview';

let full: boolean;
let attempts: number;
const quota = () => {
  attempts++;
  if (full) throw new DOMException('Synthetic phone storage full', 'QuotaExceededError');
};
beforeEach(async () => {
  await db.open();
  full = true;
  attempts = 0;
  vi.stubGlobal('caches', {
    delete: vi.fn(async (name: string) => {
      // Freeing the picture cache makes room (an async step outside IndexedDB, as on the phone).
      await new Promise((r) => setTimeout(r, 5));
      if (name === 'exercise-photos') full = false;
      return name === 'exercise-photos';
    }),
  });
  db.sessions.hook('creating').subscribe(quota);
});
afterEach(async () => {
  db.sessions.hook('creating').unsubscribe(quota);
  vi.unstubAllGlobals();
  await Promise.all(db.tables.map((t) => t.clear()));
});

const plan = PLANS[0]!;

it('the first Start tap on a full phone frees room and starts the day', async () => {
  const notShortened = vi.fn();
  const s = await startPreviewedDay('g1', { planId: plan.id, dayIndex: 0 }, { items: [], removed: [] }, notShortened);
  expect(attempts).toBe(2);
  expect(caches.delete).toHaveBeenCalledWith('exercise-photos');
  expect(s.planId).toBe(plan.id);
  expect((await getActiveSession())?.id).toBe(s.id);
  expect(await db.sessions.count()).toBe(1);
  expect(notShortened).not.toHaveBeenCalled();
});

it('still full after freeing room: the start fails and nothing is saved', async () => {
  vi.stubGlobal('caches', { delete: vi.fn(async () => true) });
  await expect(startPreviewedDay('g1', { planId: plan.id, dayIndex: 0 }, { items: [], removed: [] })).rejects.toMatchObject({ name: 'QuotaExceededError' });
  expect(attempts).toBe(2);
  expect(await db.sessions.count()).toBe(0);
});
