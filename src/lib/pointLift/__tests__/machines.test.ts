// PL-a: the machine catalog (docs/point-and-lift.md, The machine catalog). Every entry complete, every
// exercise id real, every equipment key a real EquipmentId, ids and aliases unique, alias lookup case
// insensitive.
import { describe, expect, it } from 'vitest';
import catalog from '../../../../data/catalog.json';
import raw from '../../../../data/machines.json';
import { EQUIPMENT_IDS, MACHINE_EQUIPMENT_IDS } from '../../../db/types';
import { findMachine, MACHINE_IDS, MACHINES, machineById } from '../machines';

const exerciseIds = new Set(catalog.exercises.map((e) => e.id));
const equipmentIds = new Set<string>(EQUIPMENT_IDS);
const CARDIO = new Set(['treadmill', 'bike', 'rower', 'elliptical', 'stair_climber']);

describe('data/machines.json', () => {
  it('has about 60 machines', () => {
    expect(MACHINES.length).toBeGreaterThanOrEqual(50);
    expect(MACHINES.length).toBeLessThanOrEqual(70);
  });

  it('every entry is complete: id, name, aliases, equipment, exercises, and nothing else', () => {
    for (const m of raw.machines) {
      expect(Object.keys(m).sort(), m.id).toEqual(['aliases', 'equipment', 'exercises', 'id', 'name']);
      expect(m.id, m.id).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(m.name.trim().length, m.id).toBeGreaterThan(2);
      expect(m.aliases.length, m.id).toBeGreaterThanOrEqual(2);
      for (const a of m.aliases) expect(a.trim(), m.id).toBe(a);
      expect(Array.isArray(m.exercises), m.id).toBe(true);
    }
  });

  it('every exercise id exists in data/catalog.json, listed once', () => {
    for (const m of MACHINES) {
      expect(new Set(m.exercises).size, m.id).toBe(m.exercises.length);
      for (const e of m.exercises) expect(exerciseIds.has(e), `${m.id}: ${e}`).toBe(true);
    }
  });

  it('only cardio machines have no exercise yet (the catalog has no cardio exercises)', () => {
    const none = MACHINES.filter((m) => m.exercises.length === 0);
    for (const m of none) expect(CARDIO.has(m.equipment), m.id).toBe(true);
  });

  it('every equipment key is a real EquipmentId, and every Point & Lift machine id is used', () => {
    for (const m of MACHINES) expect(equipmentIds.has(m.equipment), `${m.id}: ${m.equipment}`).toBe(true);
    const used = new Set(MACHINES.map((m) => m.equipment));
    for (const id of MACHINE_EQUIPMENT_IDS) expect(used.has(id), id).toBe(true);
  });

  it('ids are unique, and every name and alias means exactly one machine', () => {
    expect(MACHINE_IDS.size).toBe(MACHINES.length);
    const seen = new Map<string, string>();
    for (const m of MACHINES) {
      for (const w of [m.name, ...m.aliases]) {
        const k = w.toLowerCase();
        expect(seen.get(k) ?? m.id, `"${w}" in ${m.id} and ${seen.get(k)}`).toBe(m.id);
        seen.set(k, m.id);
      }
    }
  });

  it('no brand names in names or aliases', () => {
    const brands = /life ?fitness|hammer|technogym|precor|cybex|matrix|nautilus|concept ?2|stairmaster|peloton|assault|rogue|hoist|star ?trac|nordictrack|bowflex|keiser|schwinn|freemotion/i;
    for (const m of MACHINES) for (const w of [m.name, ...m.aliases]) expect(brands.test(w), `${m.id}: ${w}`).toBe(false);
  });
});

describe('lookup', () => {
  it('finds a machine by id', () => {
    expect(machineById('pec_deck')?.name).toBe('Pec deck');
    expect(machineById('nope')).toBeUndefined();
  });

  it('finds a machine by name or alias, case and spacing insensitive', () => {
    expect(findMachine('Pec Fly')?.id).toBe('pec_deck');
    expect(findMachine('  LAT   pulldown ')?.id).toBe('lat_pulldown');
    expect(findMachine('t-bar row')?.id).toBe('t_bar_row');
    expect(findMachine('ROWING MACHINE')?.id).toBe('rower');
    expect(findMachine('a spaceship')).toBeUndefined();
    expect(findMachine('')).toBeUndefined();
  });
});
