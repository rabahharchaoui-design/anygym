// PL-a round 2: the picker's words never claim more than is on. With 36 ids, "Everything" needs all
// 36, the count is over the tiles shown, and a group's All tick needs every tile of that group.
import { describe, expect, it } from 'vitest';
import { CORE_EQUIPMENT_IDS, EQUIPMENT_IDS, MACHINE_EQUIPMENT_IDS } from '../../../db/types';
import { equipmentPreset, makeGym } from '../../../db/gyms';
import { equipmentSummary, GYM_PRESETS } from '../../gymPresets';
import { equipmentCountLine, EQUIPMENT_GROUPS, groupAllOn } from '../equipmentGroups';
import { equipmentChoices } from '../funnel';

const machines = EQUIPMENT_GROUPS.find((g) => g.id === 'machines')!.items;
const fullPreset = equipmentPreset('full', 'lb');

describe("the gym's own picker (all 36 tiles)", () => {
  it('a full gym preset reads 29 of 36 on, and the Machines All tick is off', () => {
    expect(equipmentCountLine(fullPreset.equipment, EQUIPMENT_IDS)).toBe('29 of 36 on');
    expect(groupAllOn(fullPreset.equipment, machines)).toBe(false);
    expect(equipmentSummary({ ...fullPreset, unit: 'lb' })).toBe('Barbell and rack, dumbbells 5 to 100 lb + 27 more');
  });

  it('all 36 on: 36 of 36 on, Machines All on, Everything', () => {
    const all = [...EQUIPMENT_IDS];
    expect(equipmentCountLine(all, EQUIPMENT_IDS)).toBe('36 of 36 on');
    expect(groupAllOn(all, machines)).toBe(true);
    expect(equipmentSummary({ equipment: all, dumbbellRange: null, unit: 'lb' })).toBe('Everything');
  });

  it('35 of 36 (one machine off) is not Everything, and the Machines All tick is off', () => {
    const missing = EQUIPMENT_IDS.filter((id) => id !== MACHINE_EQUIPMENT_IDS[0]);
    expect(equipmentCountLine(missing, EQUIPMENT_IDS)).toBe('35 of 36 on');
    expect(groupAllOn(missing, machines)).toBe(false);
    expect(equipmentSummary({ equipment: missing, dumbbellRange: null, unit: 'lb' })).not.toBe('Everything');
  });

  it('an old gym row saved with the 29 reads 29 of 36 on and never Everything', () => {
    const old = { ...makeGym({ name: 'Old full', type: 'full', unit: 'kg' }), equipment: [...CORE_EQUIPMENT_IDS], dumbbellRange: { min: 2, max: 50, step: 2 } };
    expect(equipmentCountLine(old.equipment, EQUIPMENT_IDS)).toBe('29 of 36 on');
    expect(equipmentSummary(old)).toBe('Barbell and rack, dumbbells 2 to 50 kg + 27 more');
  });

  it('nothing on: the plain bodyweight line', () => {
    expect(equipmentCountLine([], EQUIPMENT_IDS)).toBe('Nothing: bodyweight only');
  });
});

describe('the intake (shows the 29 only)', () => {
  it('counts over what it shows: 29 of 29 on, even when a saved gym also has machines', () => {
    const choices = equipmentChoices('full');
    expect(equipmentCountLine(fullPreset.equipment, choices)).toBe('29 of 29 on');
    expect(equipmentCountLine([...EQUIPMENT_IDS], choices)).toBe('29 of 29 on');
  });
});

describe('the full gym preset card', () => {
  it('does not say Everything on (it starts at 29 of 36)', () => {
    const full = GYM_PRESETS.find((p) => p.id === 'full')!;
    expect(full.hint).not.toMatch(/everything/i);
  });
});
