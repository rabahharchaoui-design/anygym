// PLAN 5.2: XP through the real save path. Derived from what is stored, so Undo of Finish, a deleted
// set or workout and a backup and restore all give the right total with nothing stored for XP.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { exportBackup, restoreReplace } from '../backup';
import { workoutEarned } from '../finishEarned';
import { AnyGymDB } from '../schema';
import type { Load, Run, RunPoint } from '../types';
import { finishWorkout, logSet, reopenWorkout, startWorkout } from '../workouts';
import { totalXp, workoutXp, xpHistory } from '../xp';
import { parseBackup } from '../../lib/backup';
import { at } from '../../lib/gps/__tests__/fixtures';
import { toRunPoint } from '../../lib/gps';
import { XP_PER_KM, XP_PER_SET, XP_PR, XP_RUN, XP_WORKOUT, xpEvents } from '../../lib/xp';

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-xp-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const MIN = 60_000;
const SQUAT = 'barbell-back-squat';
const namer = () => (id: string) => (id === SQUAT ? 'Barbell Back Squat' : id);
const bar = (total: number): Load => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [] });
const local = (m: number, d: number, h = 18) => new Date(2026, m - 1, d, h, 0).getTime();
let k = 0;
async function workout(start: number, reps: number[], weight = 135) {
  const s = await startWorkout('g1', db, start);
  for (const r of reps) await logSet({ id: `x${++k}`, sessionId: s.id, exerciseId: SQUAT, reps: r, load: bar(weight), kind: 'work' }, db);
  await finishWorkout(s.id, db, start + 45 * MIN);
  return s.id;
}
const total = () => totalXp(namer, db);

function east(toM: number, t0: number, speed = 3, step = 100): RunPoint[] {
  const out: RunPoint[] = [];
  for (let m = 0; m <= toM + 1e-6; m += step) {
    const p = at(m, 0, t0 + m / speed);
    out.push(toRunPoint({ lat: p.lat!, lng: p.lng!, t: p.t!, accuracy: 5 }));
  }
  return out;
}
function runRow(id: string, startMs: number, meters: number): Run {
  const pts = east(meters, startMs / 1000);
  return { id, startedAt: pts[0]![2], endedAt: pts.at(-1)![2] + 1, type: 'free', movingSec: meters / 3, elapsedSec: meters / 3, distanceM: meters, points: pts, gaps: [], splits: [] } as Run;
}

describe('XP from the stored history (PLAN 5.2)', () => {
  it('a finished workout earns the workout and its working sets; warm ups do not count', async () => {
    const s = await startWorkout('g1', db, local(11, 23));
    await logSet({ id: 'w1', sessionId: s.id, exerciseId: SQUAT, reps: 5, load: bar(95), kind: 'warmup' }, db);
    for (let i = 0; i < 3; i++) await logSet({ id: `s${i}`, sessionId: s.id, exerciseId: SQUAT, reps: 5, load: bar(135), kind: 'work' }, db);
    await finishWorkout(s.id, db, local(11, 23) + 45 * MIN);
    const x = (await workoutXp(s.id, namer, db))!;
    expect(x.gain).toBe(XP_WORKOUT + 3 * XP_PER_SET);
    expect(x).toMatchObject({ before: 0, after: x.gain, levelUp: null });
    expect(await total()).toBe(x.gain);
  });

  it('a record earns XP exactly for the finish screen PR rows', async () => {
    await workout(local(11, 23), [5, 5]);
    const id = await workout(local(11, 25), [5, 7, 6]);
    const prs = (await workoutEarned(id, namer(), 'lb', db))!.prs.length;
    expect(prs).toBe(1);
    expect((await workoutXp(id, namer, db))!.gain).toBe(XP_WORKOUT + 3 * XP_PER_SET + prs * XP_PR);
  });

  it('crossing a level threshold names the level reached', async () => {
    await workout(local(11, 23), [5, 5, 5, 5]); // 120
    const id = await workout(local(11, 25), [5, 5]); // 110 more: 230, level 2 at 150
    expect((await workoutXp(id, namer, db))!.levelUp).toBe(2);
  });

  it('Undo of Finish takes the XP back, and finishing again gives it again', async () => {
    const id = await workout(local(11, 23), [5, 5]);
    const full = await total();
    expect(await reopenWorkout(id, undefined, db)).toBe(true);
    expect(await workoutXp(id, namer, db)).toBeNull();
    expect(await total()).toBe(0);
    await finishWorkout(id, db, local(11, 23) + 50 * MIN);
    expect(await total()).toBe(full);
  });

  it('a deleted set or workout takes its XP back', async () => {
    const a = await workout(local(11, 23), [5, 5]);
    await workout(local(11, 25), [5]);
    const before = await total();
    // A finished workout's set removed (as an edit of history would).
    await db.sets.delete((await db.sets.where('sessionId').equals(a).first())!.id);
    expect(await total()).toBe(before - XP_PER_SET);
    await db.sets.where('sessionId').equals(a).delete();
    await db.sessions.delete(a);
    expect(await total()).toBe(XP_WORKOUT + XP_PER_SET);
  });

  it('an imported workout earns nothing', async () => {
    await db.sessions.put({ id: 'imp', gymId: 'g1', startedAt: 1, imported: true } as never);
    await db.sets.put({ id: 'imps', sessionId: 'imp', exerciseId: SQUAT, reps: 5, load: bar(135), kind: 'work', order: 0 } as never);
    expect(await total()).toBe(0);
  });

  it('a backup and restore gives the same XP and level (nothing to carry)', async () => {
    await db.gyms.put({ id: 'g1', name: 'Club', type: 'full', unit: 'lb', equipment: ['barbell'], dumbbellRange: null, bars: { olympic: 45, womens: 35, ez_curl: null, trap: null, smith: null }, stackStep: 10, equipmentWeights: {}, plateInventory: [{ weight: 45, enabled: true }], collars: 'none', plateColors: 'black', isActive: true, createdAt: 1 } as never);
    await workout(local(11, 23), [5, 5, 5]);
    await workout(local(11, 25), [6, 6, 6]);
    const before = await total();
    const parsed = parseBackup(JSON.stringify(await exportBackup(db, local(11, 26))));
    if (!parsed.ok) throw new Error(parsed.error);
    await db.sessions.clear();
    await db.sets.clear();
    expect(await total()).toBe(0);
    await restoreReplace(parsed.backup, db);
    expect(await total()).toBe(before);
  });

  it('a measured run earns the run, its km and its records as of then; a later run never changes it', async () => {
    await db.runs.put(runRow('r1', local(11, 20), 5200));
    const one = await total();
    // A first run: the summary shows its records too (fastest mile, 5 km, longest).
    const ev1 = xpEvents(await xpHistory(namer, db));
    const recs1 = ev1.find((e) => e.kind === 'run_record')?.count ?? 0;
    expect(recs1).toBeGreaterThan(0);
    expect(one).toBe(XP_RUN + 5 * XP_PER_KM + recs1 * 50);
    // A later, faster and longer run sets its own records; the first run keeps what it earned then.
    await db.runs.put({ ...runRow('r2', local(11, 22), 6100), movingSec: 1500 });
    const ev2 = xpEvents(await xpHistory(namer, db));
    expect(ev2.filter((e) => e.source === 'run:r1')).toEqual(ev1.filter((e) => e.source === 'run:r1'));
    expect(ev2.some((e) => e.source === 'run:r2' && e.kind === 'run')).toBe(true);
  });

  it('a used Level up card earns once; an undone one earns nothing', async () => {
    const rec = { key: 'k', exerciseId: SQUAT, name: 'Squat', loadKind: 'barbell', unit: 'lb', from: 135, to: 140, reason: '', source: 'level_up', cardId: 'levelup:2026-11-16', weekKey: '2026-11-16', appliedAt: local(11, 23) };
    await db.coachChanges.bulkPut([{ ...rec, id: 'c1' }, { ...rec, id: 'c2', key: 'k2' }, { ...rec, id: 'c3', cardId: 'levelup:2026-11-23', undoneAt: local(11, 24) }] as never);
    expect(await total()).toBe(50);
  });
});
