// Weights audit MAJOR 4 (W4cable): each cable exercise is its own station. The answer once shared by
// every cable (`cable_station`) still loads for a station not answered on its own, is never deleted,
// and a station's own key round trips through a backup.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AnyGymDB } from '../schema';
import { cableStationId, equipmentWeightFor, machineHornsFor, machineStartFor, makeGym, stackStepFor } from '../gyms';
import { setEquipmentWeight, setMachineHorns } from '../equipment';
import { exportBackup, restoreReplace } from '../backup';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { machineIdFor } from '../../screens/workout/exerciseLoad';

const ROW = ['cable-seated-close-grip-row', 'Cable Seated Close Grip Row'] as const;
const PUSHDOWN = ['cable-tricep-pushdown', 'Cable Tricep Pushdown'] as const;
let db: AnyGymDB | null = null;
let n = 0;
afterEach(async () => { await db?.delete(); db = null; });

describe('cable station keys', () => {
  it('gives two cable exercises two stations, and a non cable machine its own id as before', () => {
    expect(machineIdFor(...ROW)).toBe(cableStationId(ROW[0]));
    expect(machineIdFor(...PUSHDOWN)).not.toBe(machineIdFor(...ROW));
    expect(machineIdFor('leg-press', 'Leg Press')).toBe('leg-press');
  });

  it('reads the shared answer for a station not answered on its own; its own answer wins', () => {
    const gym = makeGym({ name: 'G', type: 'full', unit: 'lb' }, 1);
    gym.equipmentWeights = { cable_station: { kind: 'stack_step', value: 10 } };
    gym.machineHorns = { cable_station: 1 };
    expect(stackStepFor(gym, machineIdFor(...ROW))).toBe(10);
    expect(equipmentWeightFor(gym, machineIdFor(...ROW))?.kind).toBe('stack_step');
    expect(machineHornsFor(gym, machineIdFor(...ROW))).toBe(1);
    gym.equipmentWeights = { ...gym.equipmentWeights, [machineIdFor(...ROW)]: { kind: 'stack_step', value: 7.5 } };
    expect(stackStepFor(gym, machineIdFor(...ROW))).toBe(7.5);
    expect(stackStepFor(gym, machineIdFor(...PUSHDOWN))).toBe(10);
    // Never borrowed by a machine that is not a cable station.
    expect(stackStepFor(gym, 'lat_pulldown')).toBe(gym.stackStep);
    expect(machineStartFor({ equipmentWeights: { cable_station: { kind: 'starting_resistance', value: 20 } } }, 'leg-press')).toBeNull();
  });

  it('keeps the shared answer when one station is answered, and each station after a backup round trip', async () => {
    db = new AnyGymDB(`w4-cable-${n++}`);
    await db.open();
    const gym = makeGym({ name: 'Two stations', type: 'full', unit: 'lb' }, 1);
    gym.equipmentWeights = { cable_station: { kind: 'stack_step', value: 10 } };
    await db.gyms.add(gym);
    await setEquipmentWeight(gym.id, machineIdFor(...PUSHDOWN), { kind: 'stack_step', value: 5 }, db, 'lb');
    await setMachineHorns(gym.id, machineIdFor(...PUSHDOWN), 2, db);
    const saved = (await db.gyms.get(gym.id))!;
    expect(saved.equipmentWeights.cable_station).toEqual({ kind: 'stack_step', value: 10 });

    const parsed = parseBackup(serializeBackup(await exportBackup(db, 1)));
    if (!parsed.ok) throw new Error('backup did not parse');
    await db.gyms.clear();
    await restoreReplace(parsed.backup, db);
    const back = (await db.gyms.get(gym.id))!;
    expect(stackStepFor(back, machineIdFor(...ROW))).toBe(10);
    expect(stackStepFor(back, machineIdFor(...PUSHDOWN))).toBe(5);
    expect(machineHornsFor(back, machineIdFor(...PUSHDOWN))).toBe(2);
  });
});
