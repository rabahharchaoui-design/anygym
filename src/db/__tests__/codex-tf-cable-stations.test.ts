// PLAN 1.7 (load input), SPEC 5.2–5.3; weights audit MAJOR 4 (cable station identity).
import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { makeGym } from '../gyms';
import { setEquipmentWeight } from '../equipment';
import { loadSetupFor, machineIdFor, prefillLoad } from '../../screens/workout/exerciseLoad';
import { stackLoad } from '../../lib/load';

const db = new AnyGymDB('codex-tf-cable-stations');
afterEach(async () => { await db.delete(); });

// The row exercise uses the first physical station; pushdown uses a second one at this gym.
// Today's API identifies the setting through the exercise; a station-selection API will need
// to replace these calls when the fix supplies explicit physical station identities.
// PLAN 1.7; weights audit MAJOR 4: fixed in W4cable (each cable exercise is its own station; the shared answer still loads).
it('keeps a legacy cable setting and independent steps for two physical stations after reload', async () => {
  await db.open();
  const gym = makeGym({ name: 'Two cable stations', type: 'full', unit: 'lb' }, 1);
  await db.gyms.add(gym);
  const row = ['cable-seated-close-grip-row', 'Cable Seated Close Grip Row'] as const;
  const pushdown = ['cable-tricep-pushdown', 'Cable Tricep Pushdown'] as const;

  // A pre-fix setting must still load, including for the existing picker and saved loads.
  await setEquipmentWeight(gym.id, 'cable_station', { kind: 'stack_step', value: 10 }, db, 'lb');
  const legacy = (await db.gyms.get(gym.id))!;
  expect(loadSetupFor(legacy, 'stack', ...row).stackStep).toBe(10);
  expect(prefillLoad(stackLoad(20, 'lb'), 'stack', legacy, ...row)?.stackValue).toBe(20);

  // Keep the first station at 10 lb and configure the other station in 5 lb increments.
  await setEquipmentWeight(gym.id, machineIdFor(...row), { kind: 'stack_step', value: 10 }, db, 'lb');
  await setEquipmentWeight(gym.id, machineIdFor(...pushdown), { kind: 'stack_step', value: 5 }, db, 'lb');
  const reloaded = (await db.gyms.get(gym.id))!;
  expect(loadSetupFor(reloaded, 'stack', ...row).stackStep).toBe(10);
  expect(loadSetupFor(reloaded, 'stack', ...pushdown).stackStep).toBe(5);
  expect(prefillLoad(stackLoad(15, 'lb'), 'stack', reloaded, ...row)).toBeNull();
  expect(prefillLoad(stackLoad(15, 'lb'), 'stack', reloaded, ...pushdown)?.stackValue).toBe(15);
});
