// PLAN 7.2: Gyms → Equipment weights lists only what a gym has or was answered at; a changed answer
// is what the next workout's numbers are made from (through lib/load, never the screen).
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../../db/schema';
import { makeGym } from '../../db/gyms';
import { setEquipmentWeight } from '../../db/equipment';
import type { Gym } from '../../db/types';
import { equipmentWeightRows, sidesText } from '../equipmentWeights';
import { barbellLoad } from '../load';
import { loadSetupFor } from '../../screens/workout/exerciseLoad';

const names: Record<string, string> = { 'leg-press': 'Leg Press', 'lat-pulldown': 'Lat Pulldown', 'cable-tricep-pushdown': 'Cable Tricep Pushdown' };
const nameOf = (id: string) => names[id];
const gymWith = (patch: Partial<Gym>): Gym => ({ ...makeGym({ name: 'G', type: 'none', unit: 'lb' }, 1), equipment: [], ...patch });

let db: AnyGymDB | null = null;
let n = 0;
afterEach(async () => {
  await db?.delete();
  db = null;
});

describe('equipment weight rows', () => {
  it('shows nothing for a gym with nothing that needs a weight (the honest empty state)', () => {
    expect(equipmentWeightRows(gymWith({ equipment: ['dumbbells', 'flat_bench'] }), nameOf)).toEqual([]);
  });

  it('lists a Smith machine and an EZ bar the gym has as Not set, never a trap bar it was never asked about', () => {
    const rows = equipmentWeightRows(gymWith({ equipment: ['smith_machine', 'ez_curl_bar'] }), nameOf);
    expect(rows.map((r) => [r.id, r.value])).toEqual([
      ['smith_machine', null],
      ['ez_curl_bar', null],
    ]);
    expect(rows[0]).toMatchObject({ name: 'Smith machine bar', kind: 'smith', group: 'bars' });
  });

  it('shows a saved bar even without the equipment, plates only in words, and the bar weight from gym.bars', () => {
    const gym = gymWith({ equipmentWeights: { smith_machine: { kind: 'plates_only', value: 0 } } });
    gym.bars = { ...gym.bars, smith: 0, trap: 55 };
    const rows = equipmentWeightRows(gym, nameOf);
    expect(rows.map((r) => [r.id, r.value])).toEqual([
      ['smith_machine', 'Plates only'],
      ['trap_bar', '55 lb'],
    ]);
  });

  it('lists each answered machine once: starting weight, sides, stack step, each cable station on its own', () => {
    const gym = gymWith({
      equipmentWeights: {
        'leg-press': { kind: 'starting_resistance', value: 118 },
        'lat-pulldown': { kind: 'stack_step', value: 10 },
        'cable_station:cable-tricep-pushdown': { kind: 'stack_step', value: 5 },
        cable_station: { kind: 'stack_step', value: 5 },
      },
      machineHorns: { 'leg-press': 2, 'hack-squat': 1 },
    });
    const rows = equipmentWeightRows(gym, nameOf);
    expect(rows.map((r) => [r.id, r.group, r.value])).toEqual([
      ['hack-squat', 'plate_machines', null],
      ['leg-press', 'plate_machines', 'Starts at 118 lb'],
      ['cable_station:cable-tricep-pushdown', 'stacks', 'Goes up by 5 lb'],
      ['lat-pulldown', 'stacks', 'Goes up by 10 lb'],
      ['cable_station', 'stacks', 'Goes up by 5 lb'],
    ]);
    expect(rows.find((r) => r.id === 'cable_station:cable-tricep-pushdown')?.name).toBe('Cable Tricep Pushdown');
    expect(rows.find((r) => r.id === 'cable_station')?.name).toBe('Other cable stations');
    expect(sidesText(rows.find((r) => r.id === 'leg-press')?.horns)).toBe('Loads on both sides');
    expect(sidesText(rows.find((r) => r.id === 'hack-squat')?.horns)).toBe('Loads on one side');
    expect(sidesText(null)).toBeNull();
  });

  it('uses kg words for a kg gym', () => {
    const rows = equipmentWeightRows(gymWith({ unit: 'kg', equipmentWeights: { 'leg-press': { kind: 'starting_resistance', value: 52.5 } } }), nameOf);
    expect(rows[0]?.value).toBe('Starts at 52.5 kg');
  });
});

describe('a changed answer is what the workout loads', () => {
  it('the Smith bar typed here is the base of the Smith lift and its plate total, through lib/load', async () => {
    db = new AnyGymDB(`ew-${++n}`);
    const gym = gymWith({ equipment: ['smith_machine'] });
    await db.gyms.put(gym);
    const name = 'Smith Machine Bench Press';
    // Not answered: no base, so no total (the screen shows "+ bar", never a made up number).
    expect(loadSetupFor(gym, 'barbell', 'Smith_Machine_Bench_Press', name).base).toBeNull();
    expect(barbellLoad(gym.bars.smith, [45], 'none', 'lb', 'smith')).toBeNull();
    const after = await setEquipmentWeight(gym.id, 'smith_machine', { kind: 'bar_weight', value: 25 }, db, 'lb');
    const setup = loadSetupFor(after, 'barbell', 'Smith_Machine_Bench_Press', name);
    expect(setup.base).toBe(25);
    expect(barbellLoad(setup.base, [45], setup.collars, 'lb', 'smith')?.total).toBe(115);
    // Changed again: the next numbers follow the new answer.
    const again = await setEquipmentWeight(gym.id, 'smith_machine', { kind: 'bar_weight', value: 15 }, db, 'lb');
    const base = loadSetupFor(again, 'barbell', 'Smith_Machine_Bench_Press', name).base;
    expect(barbellLoad(base, [45], 'none', 'lb', 'smith')?.total).toBe(105);
    expect(equipmentWeightRows(again, nameOf)[0]?.value).toBe('15 lb');
  });
});
