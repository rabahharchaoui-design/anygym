// PL-a: the Point & Lift machines are appended to the equipment ids. Saved data is sacred: a gym row
// and a backup made before them load byte for byte the same, and a full plan fit is judged on the same
// 29 items as before. The words never claim more than is on: Everything only with all 36.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parseBackup, RECORD_CHECKS } from '../../lib/backup';
import { equipmentSummary } from '../../lib/gymPresets';
import { EQUIPMENT_GROUPS } from '../../lib/intake/equipmentGroups';
import { EQUIPMENT_LABEL } from '../../lib/intake/options';
import { ART_IDS } from '../../screens/intake/EquipmentArt';
import { exportBackup, restoreReplace } from '../backup';
import { makeGym } from '../gyms';
import { setGymEquipment } from '../gymList';
import { AnyGymDB } from '../schema';
import { CORE_EQUIPMENT_IDS, EQUIPMENT_IDS, MACHINE_EQUIPMENT_IDS, type Gym } from '../types';

/** The list exactly as it shipped before PL-a (PLAN 3.5j), typed out so a reorder anywhere fails here. */
const BEFORE_PLA = [
  'barbell_rack', 'flat_bench', 'adjustable_bench', 'dumbbells', 'kettlebells', 'cable_station', 'smith_machine', 'leg_press',
  'leg_extension', 'leg_curl', 'chest_press_machine', 'pec_deck', 'lat_pulldown', 'seated_row', 'shoulder_press_machine',
  'calf_raise_machine', 'hip_adductor_abductor', 'hyperextension_bench', 'pull_up_bar', 'dip_station', 'resistance_bands',
  'ez_curl_bar', 'treadmill', 'bike', 'stair_climber', 'rower', 'jump_rope', 'elliptical', 'yoga_mat',
];

let db: AnyGymDB;
let n = 0;
beforeEach(async () => {
  db = new AnyGymDB(`anygym-pla-${n++}`);
  await db.open();
});
afterEach(async () => {
  await db.delete();
});

const oldFullGym = (): Gym => ({ ...makeGym({ name: 'Old full', type: 'full', unit: 'lb', isActive: true }), equipment: [...CORE_EQUIPMENT_IDS], dumbbellRange: { min: 5, max: 100, step: 5 } });

describe('the equipment id list is append only', () => {
  it('the 29 old ids keep their order and spelling; the 7 machines come after them', () => {
    expect([...CORE_EQUIPMENT_IDS]).toEqual(BEFORE_PLA);
    expect(EQUIPMENT_IDS.slice(0, BEFORE_PLA.length)).toEqual(BEFORE_PLA);
    expect(EQUIPMENT_IDS.slice(BEFORE_PLA.length)).toEqual([...MACHINE_EQUIPMENT_IDS]);
    expect(new Set(EQUIPMENT_IDS).size).toBe(EQUIPMENT_IDS.length);
  });

  it('each new id has a label, one picker group (Machines) and a drawing', () => {
    const machines = EQUIPMENT_GROUPS.find((g) => g.id === 'machines')!.items;
    for (const id of MACHINE_EQUIPMENT_IDS) {
      expect(EQUIPMENT_LABEL[id].length).toBeGreaterThan(2);
      expect(EQUIPMENT_GROUPS.filter((g) => g.items.includes(id))).toHaveLength(1);
      expect(machines).toContain(id);
      expect(ART_IDS).toContain(id);
    }
  });
});

describe('saved data from before PL-a', () => {
  it('an old gym row loads byte for byte the same and passes the backup check', async () => {
    const gym = oldFullGym();
    const before = JSON.stringify(gym);
    await db.gyms.add(gym);
    const read = (await db.gyms.get(gym.id))!;
    expect(JSON.stringify(read)).toBe(before);
    expect(RECORD_CHECKS.gyms(read)).toBe(true);
  });

  it('an old full gym reads what it has (not Everything); editing it keeps the old order with a new machine last', async () => {
    const gym = oldFullGym();
    expect(equipmentSummary(gym)).toBe('Barbell and rack, dumbbells 5 to 100 lb + 27 more');
    await db.gyms.add(gym);
    const next = await setGymEquipment(gym.id, [...gym.equipment, 'hack_squat'], undefined, db);
    expect(next.equipment).toEqual([...BEFORE_PLA, 'hack_squat']);
  });

  it('a backup exported before PL-a restores the gym rows byte for byte, and round trips again unchanged', async () => {
    const gym = oldFullGym();
    const hotel: Gym = { ...makeGym({ name: 'Hotel', type: 'hotel', unit: 'kg' }), equipment: ['dumbbells', 'adjustable_bench', 'cable_station', 'treadmill', 'elliptical', 'yoga_mat'], dumbbellRange: { min: 2, max: 22, step: 2 } };
    await db.gyms.bulkAdd([gym, hotel]);
    const text = JSON.stringify(await exportBackup(db, 1_700_000_000_000));
    const gymsBefore = JSON.stringify((await db.gyms.toArray()).sort((a, b) => a.id.localeCompare(b.id)));

    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const fresh = new AnyGymDB(`anygym-pla-restore-${n++}`);
    await fresh.open();
    try {
      await restoreReplace(parsed.backup, fresh);
      const gymsAfter = JSON.stringify((await fresh.gyms.toArray()).sort((a, b) => a.id.localeCompare(b.id)));
      expect(gymsAfter).toBe(gymsBefore);
      const again = JSON.stringify(await exportBackup(fresh, 1_700_000_000_000));
      expect(JSON.parse(again).tables.gyms).toEqual(JSON.parse(text).tables.gyms);
    } finally {
      await fresh.delete();
    }
  });

  it('a gym that already has a Point & Lift machine passes the backup check too', () => {
    const gym: Gym = { ...oldFullGym(), equipment: [...EQUIPMENT_IDS] };
    expect(RECORD_CHECKS.gyms(gym)).toBe(true);
    expect(equipmentSummary(gym)).toBe('Everything');
  });
});

describe('new gyms and the intake are as before PL-a', () => {
  it('a new full gym is the core 29; the intake asks the core 29', async () => {
    const { equipmentPreset } = await import('../gyms');
    const { equipmentChoices } = await import('../../lib/intake/funnel');
    expect(equipmentPreset('full', 'lb').equipment).toEqual(BEFORE_PLA);
    expect([...equipmentChoices('full')]).toEqual(BEFORE_PLA);
  });
});
