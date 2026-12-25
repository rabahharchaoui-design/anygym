// Issue #21 (SPEC 9.2): Merge on a fresh install. The gym the app made by itself at first start gives
// way to the restored ones when nothing on this phone was ever said or done with it; the backup's active
// gym is then the active one. A gym the person touched in any way stays, also under the same name.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { exportBackup, restoreMerge } from '../backup';
import { ensureFirstGym } from '../bootstrap';
import { setGymUnit } from '../equipment';
import { confirmGymEquipment } from '../gymCheck';
import { setGymDetails, setGymEquipment } from '../gymList';
import { switchGym } from '../gymSwitch';
import { makeGym } from '../gyms';
import { saveIntake } from '../intake';
import { RUN_LIVE_KEY } from '../runs';
import { AnyGymDB } from '../schema';
import { rememberBudget } from '../timeBudget';
import type { Gym, Run } from '../types';

let old: AnyGymDB;
let phone: AnyGymDB;
let restored: Gym;
beforeEach(async () => {
  old = new AnyGymDB(`merge21-old-${crypto.randomUUID()}`);
  phone = new AnyGymDB(`merge21-new-${crypto.randomUUID()}`);
  await old.open();
  await phone.open();
  // The old phone's gym: the default name, used, its place said (Dec 24).
  restored = { ...makeGym({ name: 'My Gym', type: 'full', unit: 'lb', isActive: true }, 1000), place: 'mix', lastUsedAt: 5 };
  await old.gyms.add(restored);
  await old.sessions.add({ id: 's1', gymId: restored.id, startedAt: 5000, endedAt: 6000, imported: false });
  await old.sets.add({ id: 's1-1', sessionId: 's1', exerciseId: 'bench', order: 0, kind: 'work', uncertain: false, reps: 5 });
  await old.exerciseSettings.add({ exerciseId: 'leg-press', gymId: restored.id, loadType: 'stack' });
});
afterEach(async () => {
  await old.delete();
  await phone.delete();
});

const file = async () => {
  const parsed = parseBackup(serializeBackup(await exportBackup(old)));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.backup;
};
const gyms = () => phone.gyms.orderBy('createdAt').toArray();
const active = async () => (await gyms()).filter((g) => g.isActive).map((g) => g.id);

describe('Merge on a fresh install', () => {
  it('leaves the restored gym only, active, exactly as it was backed up', async () => {
    await ensureFirstGym(phone);
    expect(await restoreMerge(await file(), phone)).toEqual({ workouts: 1, sets: 1 });
    expect(await gyms()).toEqual([restored]);
    expect(await phone.exerciseSettings.toArray()).toEqual(await old.exerciseSettings.toArray());
    // The same file once more changes nothing.
    await restoreMerge(await file(), phone);
    expect(await gyms()).toEqual([restored]);
  });

  it('the first questions answered with the place skipped (nothing said about the gym): it still gives way', async () => {
    await ensureFirstGym(phone);
    await saveIntake({ goal: 'muscle', units: { weight: 'lb', distance: 'mi', measure: 'in' }, skipped: ['place'] }, phone);
    await restoreMerge(await file(), phone);
    expect(await gyms()).toEqual([restored]);
  });

  it('several restored gyms: the one active in the backup is active, the others are not', async () => {
    const hotel = makeGym({ name: 'Hotel', type: 'hotel', unit: 'kg' }, 500);
    await old.gyms.add(hotel);
    await ensureFirstGym(phone);
    await restoreMerge(await file(), phone);
    expect(await gyms()).toEqual([hotel, restored]);
  });

  it.each([[0], [2]])('a backup with %i active gyms still leaves one active (the one the old phone used)', async (n) => {
    const hotel = makeGym({ name: 'Hotel', type: 'hotel', unit: 'kg', isActive: n === 2 }, 500);
    await old.gyms.bulkPut([hotel, { ...restored, isActive: n === 2 }]);
    await ensureFirstGym(phone);
    await restoreMerge(await file(), phone);
    expect(await gyms()).toHaveLength(2);
    expect(await active()).toEqual([hotel.id]);
  });

  it('a backup with an unfinished run: the gym gives way and the run is back with its state', async () => {
    const run: Run = { id: 'r1', startedAt: 7000, type: 'free', movingSec: 0, elapsedSec: 0, distanceM: 0, points: [], gaps: [], splits: [] };
    await old.runs.add(run);
    await ensureFirstGym(phone);
    const backup = { ...(await file()), runLive: { runId: 'r1', snapshot: '{"id":"r1"}' } };
    expect(await restoreMerge(backup, phone)).toMatchObject({ workouts: 1, run: true });
    expect(await gyms()).toEqual([restored]);
    expect((await phone.runs.toArray()).map((r) => r.id)).toEqual(['r1']);
    expect((await phone.kv.get(RUN_LIVE_KEY))?.value).toBe('{"id":"r1"}');
  });
});

describe('a gym that is not provably untouched stays, active, as it is', () => {
  const touches: Array<[string, (g: Gym) => Promise<unknown>]> = [
    ['a workout here', (g) => phone.sessions.add({ id: 'mine', gymId: g.id, startedAt: 9000, endedAt: 9500, imported: false })],
    ['a set lifted here in a workout at another gym', (g) => phone.sets.add({ id: 'x', sessionId: 'gone', exerciseId: 'bench', order: 0, kind: 'work', uncertain: false, reps: 5, gymId: g.id } as never)],
    ['a run on this phone', () => phone.runs.add({ id: 'run', startedAt: 1, endedAt: 2, type: 'free', movingSec: 1, elapsedSec: 1, distanceM: 3, points: [], gaps: [], splits: [] })],
    ['a machine answer', (g) => phone.exerciseSettings.add({ exerciseId: 'row', gymId: g.id, loadType: 'stack' })],
    ['renamed', (g) => setGymDetails(g.id, { name: 'Iron House' }, phone)],
    ['a city', (g) => setGymDetails(g.id, { city: 'Tokyo' }, phone)],
    ['equipment changed', (g) => setGymEquipment(g.id, ['dumbbells'], undefined, phone)],
    ['a rack typed', (g) => setGymEquipment(g.id, g.equipment, { min: 5, max: 80, step: 5 }, phone)],
    ['equipment confirmed as it is', (g) => confirmGymEquipment(g.id, 77, phone)],
    ['the unit changed', (g) => setGymUnit(g.id, 'kg', phone)],
    ['a time picked', (g) => rememberBudget(g.id, 45, phone)],
    ['made active by hand', (g) => switchGym(g.id, null, phone, 88)],
    ['the place answered in the questions', () => saveIntake({ place: 'full' }, phone)],
    ['another gym added', () => phone.gyms.add(makeGym({ name: 'Park', type: 'none', unit: 'lb' }, 1))],
    ['a field this app does not know', (g) => phone.gyms.put({ ...g, later: 1 } as never)],
  ];
  it.each(touches)('%s', async (_what, touch) => {
    const first = await ensureFirstGym(phone);
    await touch(first);
    const before = await gyms();
    await restoreMerge(await file(), phone);
    const after = await gyms();
    expect(after).toHaveLength(before.length + 1);
    for (const g of before) expect(after).toContainEqual(g);
    expect(after).toContainEqual({ ...restored, isActive: false });
    expect(await active()).toEqual([first.id]);
  });

  it('a backup with no gym, or with this very gym: nothing is removed', async () => {
    const first = await ensureFirstGym(phone);
    const backup = await file();
    await restoreMerge({ ...backup, tables: { ...backup.tables, gyms: [] } }, phone);
    expect(await gyms()).toEqual([first]);
    await phone.sessions.clear();
    await phone.sets.clear();
    await phone.exerciseSettings.clear();
    await restoreMerge({ ...backup, tables: { ...backup.tables, gyms: [{ ...first, name: 'Club' }, restored] } }, phone);
    expect(await gyms()).toContainEqual(first);
    expect(await active()).toEqual([first.id]);
  });

  it('a backup whose rows name this gym without holding it: it stays', async () => {
    const first = await ensureFirstGym(phone);
    const backup = await file();
    const sessions = backup.tables.sessions.map((s) => ({ ...s, gymId: first.id }));
    await restoreMerge({ ...backup, tables: { ...backup.tables, sessions } }, phone);
    expect(await gyms()).toContainEqual(first);
  });
});
