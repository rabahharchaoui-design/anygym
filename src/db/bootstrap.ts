import { makeGym } from './gyms';
import { dropWarmLive } from './warmLive';
import { db as defaultDb, type AnyGymDB } from './schema';
import type { Gym } from './types';

/** The gym the first start makes (issue 21: db/untouched.ts compares with it). */
export const firstGym = (now?: number): Gym => makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, now);

/**
 * First launch: if there are no gyms, create "My Gym" (full, lb, active).
 * Idempotent: the count and the add run in one readwrite transaction, which
 * IndexedDB serializes, so concurrent calls still leave exactly one gym.
 * Returns the active gym.
 */
export async function ensureFirstGym(db: AnyGymDB = defaultDb): Promise<Gym> {
  return db.transaction('rw', db.gyms, async () => {
    if ((await db.gyms.count()) === 0) {
      await db.gyms.add(firstGym());
    }
    const gym = await activeGymIn(db);
    if (!gym) throw new Error('No gym after ensureFirstGym');
    return gym;
  });
}

/** The active gym, or the oldest gym if none is flagged active. */
export async function getActiveGym(db: AnyGymDB = defaultDb): Promise<Gym | undefined> {
  return db.transaction('r', db.gyms, () => activeGymIn(db));
}

async function activeGymIn(db: AnyGymDB): Promise<Gym | undefined> {
  const gyms = await db.gyms.orderBy('createdAt').toArray();
  return gyms.find((g) => g.isActive) ?? gyms[0];
}

let started: Promise<Gym> | null = null;

/**
 * App start: run ensureFirstGym once per page load. Resolves to the gym active NOW (read again on
 * every call), never the one that was active at page load: a switch from the pill counts at once.
 */
export function startDb(db: AnyGymDB = defaultDb): Promise<Gym> {
  return firstGymOnce(db).then(async (first) => (await getActiveGym(db)) ?? first);
}

/** PLAN PERF1: the app's own database has started in this page (a screen drawn again can skip waiting for it). */
let startedOk = false;
export const dbStarted = (): boolean => startedOk;

function firstGymOnce(db: AnyGymDB): Promise<Gym> {
  if (!started) {
    const attempt: Promise<Gym> = ensureFirstGym(db);
    started = attempt;
    if (db === defaultDb) attempt.then(() => started === attempt && (startedOk = true), () => undefined);
    // A failed start is not kept (PLAN 2.0f): the next call tries again, so one transient storage
    // error never blocks starting a workout until a reload. Only this attempt clears itself.
    attempt.catch(() => {
      if (started === attempt) started = null;
    });
  }
  return started;
}

/** After a restore the gyms may have changed: the next startDb() looks again. */
export function resetStartDb(): void {
  started = null;
  startedOk = false;
  // PLAN PERF1: a restore replaced the data: no screen kept from before it is drawn again as it was.
  dropWarmLive();
}
