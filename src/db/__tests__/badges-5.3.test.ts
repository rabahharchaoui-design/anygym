// PLAN 5.3: the six run and gym badges from saved data, through the one M18 store (db/badges.ts):
// stored once, with the date of the save that earned them, and carried by a backup and restore.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listBadges } from '../badges';
import { exportBackup, restoreReplace } from '../backup';
import { awardOnSave } from '../finishEarned';
import { gymBadges } from '../gymBadges';
import { makeGym } from '../gyms';
import { runBadges } from '../runEarned';
import { AnyGymDB } from '../schema';
import type { Gym, Run, Session, WorkoutSet } from '../types';
import { parseBackup } from '../../lib/backup';

let db: AnyGymDB;
let name = '';
let n = 0;
beforeEach(async () => {
  name = `anygym-badges53-${n++}`;
  db = new AnyGymDB(name);
  await db.open();
});
afterEach(async () => {
  db.close();
  await Dexie.delete(name);
});

const MIN = 60_000;
/** Mon 14 Dec 2026, 18:00 local, plus `days`. */
const day = (days: number) => new Date(2026, 11, 14 + days, 18, 0).getTime();

async function gym(over: Partial<Gym> & { name: string; type: Gym['type'] }): Promise<Gym> {
  const g = { ...makeGym({ name: over.name, type: over.type, unit: over.unit ?? 'lb' }), ...over };
  await db.gyms.put(g);
  return g;
}

let sid = 0;
async function workout(g: Gym, startedAt: number, sets: Partial<WorkoutSet>[], more: Partial<Session> = {}): Promise<string> {
  const id = `s${++sid}`;
  await db.sessions.put({ id, gymId: g.id, startedAt, endedAt: startedAt + 45 * MIN, imported: false, ...more });
  await db.sets.bulkPut(sets.map((s, i) => ({ id: `${id}-${i}`, sessionId: id, exerciseId: 'barbell-back-squat', order: i, kind: 'work' as const, uncertain: false, reps: 5, ...s })));
  return id;
}
const squat = (total: number, unit: 'lb' | 'kg' = 'lb'): Partial<WorkoutSet> => ({ load: { kind: 'barbell', unit, total, barWeight: unit === 'lb' ? 45 : 20, barId: 'olympic', perSide: [] } });
const ids = async (sessionId: string) => (await awardOnSave(sessionId, db, gymBadges)).map((b) => b.id);

function run(id: string, meters: number, startedAt: number): Run {
  const steps = Math.max(1, Math.round(meters / 15));
  const points = Array.from({ length: steps + 1 }, (_, i) => [40.78 + (i * (meters / steps)) / 111_195, -73.96, startedAt + i * 5000, 5] as [number, number, number, number]);
  const movingSec = steps * 5;
  return { id, startedAt, endedAt: startedAt + movingSec * 1000, type: 'free', movingSec, elapsedSec: movingSec, distanceM: meters, points, gaps: [], splits: [], splitUnit: 'km', timedM: meters, autoPauses: [] };
}

describe('plate-master from saved sets', () => {
  it('a 225 lb barbell squat at a lb gym earns it once, dated with the save; later workouts do not again', async () => {
    const g = await gym({ name: 'Iron', type: 'full' });
    const first = await workout(g, day(0), [squat(135), squat(225)]);
    expect(await ids(first)).toContain('plate-master');
    expect((await db.badges.get('plate-master'))).toEqual({ id: 'plate-master', earnedAt: day(0) + 45 * MIN, sessionId: first });
    const second = await workout(g, day(2), [squat(245)]);
    expect(await ids(second)).not.toContain('plate-master');
    expect(await ids(first)).toContain('plate-master'); // the finish screen read again: the same one, its first date
    expect((await db.badges.get('plate-master'))!.earnedAt).toBe(day(0) + 45 * MIN);
  });
  it('224.9 lb, a warm up at 225, an unsure 225 or a machine at 225 earn nothing', async () => {
    const g = await gym({ name: 'Iron', type: 'full' });
    const s = await workout(g, day(0), [
      squat(224.9),
      { ...squat(225), kind: 'warmup' },
      { ...squat(225), uncertain: true },
      { exerciseId: 'angled-machine-leg-press', load: { kind: 'plate_machine', unit: 'lb', total: 225, perSide: [90] } },
      { exerciseId: 'smith-machine-upright-row', load: { kind: 'barbell', unit: 'lb', total: 225, barWeight: 25, barId: 'smith', perSide: [100] } },
    ]);
    expect(await ids(s)).not.toContain('plate-master');
  });
  it('a kg gym needs 100 kg; the set at its own gym decides the unit', async () => {
    const kg = await gym({ name: 'Kilo', type: 'full', unit: 'kg' });
    expect(await ids(await workout(kg, day(0), [squat(97.5, 'kg')]))).not.toContain('plate-master');
    expect(await ids(await workout(kg, day(1), [squat(100, 'kg')]))).toContain('plate-master');
  });
});

describe('hotel-hero from the gym preset', () => {
  it('a gym merely named "Hotel" (a Full gym preset) earns nothing; one made from Hotel gym does', async () => {
    const named = await gym({ name: 'Hotel Marriott', type: 'full' });
    expect(await ids(await workout(named, day(0), [squat(95)]))).not.toContain('hotel-hero');
    const hotel = await gym({ name: 'Downtown', type: 'hotel' });
    expect(await ids(await workout(hotel, day(1), [squat(95)]))).toContain('hotel-hero');
  });
  it('a workout with warm ups only at a hotel gym earns nothing', async () => {
    const hotel = await gym({ name: 'Hotel gym', type: 'hotel' });
    expect(await ids(await workout(hotel, day(0), [{ ...squat(95), kind: 'warmup' }]))).toEqual([]);
  });
});

describe('iron-week from the active plan', () => {
  const PLAN = 'beginner-full-body-3-day';
  it('the third plan day of the week earns it; a Quick workout does not stand in', async () => {
    await db.planState.put({ id: 'active', planId: PLAN, startedAt: day(-7), weekIndex: 0, nextDayIndex: 0, doneDays: [] });
    const g = await gym({ name: 'Iron', type: 'full' });
    const d1 = await workout(g, day(0), [squat(95)], { planId: PLAN, dayId: '1' });
    const d2 = await workout(g, day(2), [squat(95)], { planId: PLAN, dayId: '2' });
    const quick = await workout(g, day(3), [squat(95)]);
    for (const s of [d1, d2]) expect(await ids(s)).not.toContain('iron-week');
    const q = await ids(quick);
    expect(q).not.toContain('iron-week');
    expect(q).toContain('week-complete');
    const d3 = await workout(g, day(4), [squat(95)], { planId: PLAN, dayId: '3' });
    expect(await ids(d3)).toContain('iron-week');
  });
});

describe('run badges', () => {
  it('a 5.00 km run earns 5K once, dated with its save; 4.99 km earns nothing; a longer run adds only what is new', async () => {
    await db.runs.bulkPut([run('short', 4_990, day(0)), run('five', 5_000, day(1)), run('ten', 10_050, day(2))]);
    expect(await runBadges('short', db)).toEqual([]);
    const five = await runBadges('five', db);
    expect(five.map((b) => b.id)).toEqual(['5k']);
    expect(five[0]!.earnedAt).toBe((await db.runs.get('five'))!.endedAt);
    expect((await runBadges('five', db)).map((b) => b.id)).toEqual(['5k']);
    expect((await runBadges('ten', db)).map((b) => b.id)).toEqual(['10k']);
    expect((await listBadges(db)).filter((b) => b.id === '5k')).toHaveLength(1);
  });
  it('a run still going or one with no GPS earns nothing', async () => {
    const going = run('going', 6_000, day(0));
    delete going.endedAt;
    await db.runs.bulkPut([going, { ...run('nogps', 6_000, day(1)), points: [] }]);
    expect(await runBadges('going', db)).toEqual([]);
    expect(await runBadges('nogps', db)).toEqual([]);
    expect(await runBadges('missing', db)).toEqual([]);
  });
});

describe('backup and restore', () => {
  it('the new badges travel in a backup, come back exactly on Replace, and are never awarded twice', async () => {
    const g = await gym({ name: 'Hotel gym', type: 'hotel' });
    const s = await workout(g, day(0), [squat(225)]);
    await awardOnSave(s, db, gymBadges);
    await db.runs.put(run('half', 21_100, day(1)));
    await runBadges('half', db);
    const before = await listBadges(db);
    expect(before.map((b) => b.id).sort()).toEqual(['10k', '5k', 'first-workout', 'half-marathon', 'hotel-hero', 'lifted-t1', 'plate-master']);
    const parsed = parseBackup(JSON.stringify(await exportBackup(db, day(3))));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    await db.badges.clear();
    await restoreReplace(parsed.backup, db);
    expect(await listBadges(db)).toEqual(before);
    await awardOnSave(s, db, gymBadges);
    await runBadges('half', db);
    expect(await listBadges(db)).toEqual(before);
  });
});
