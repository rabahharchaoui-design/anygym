// Gyms → Equipment weights (PLAN 7.2, SPEC 5.3 and 8.7): which saved or needed weight answers one
// gym shows, and the words for each. Pure: the gym in, rows out. Only what this gym has (its
// equipment list) or was answered at it. A value never given is null ("Not set"), never a guess.
// No weight math: numbers are only formatted by lib/load.
import type { BarId, EquipmentWeight, Gym } from '../db/types';
import type { PromptKind } from './equipmentPrompt';
import { formatWeight } from './load';

export type WeightGroup = 'bars' | 'plate_machines' | 'stacks';

export type WeightRow = {
  /** The machine id the answer is saved under (db/equipment.ts setEquipmentWeight). */
  id: string;
  name: string;
  kind: PromptKind;
  group: WeightGroup;
  /** The saved answer in words ("45 lb", "Plates only", "Goes up by 10 lb"); null: never given. */
  value: string | null;
  /** A plate machine: its "Loads on" answer, null when not answered. */
  horns?: 1 | 2 | null;
};

/** Bars whose weight varies by brand (SPEC 5.3), in the order shown. `has`: the equipment id that means the gym has it. */
const BARS: ReadonlyArray<{ id: string; bar: BarId; name: string; kind: PromptKind; has?: string }> = [
  { id: 'smith_machine', bar: 'smith', name: 'Smith machine bar', kind: 'smith', has: 'smith_machine' },
  { id: 'ez_curl_bar', bar: 'ez_curl', name: 'EZ curl bar', kind: 'ez_curl', has: 'ez_curl_bar' },
  // No equipment id says a gym has a trap bar: it shows once it was answered here.
  { id: 'trap_bar', bar: 'trap', name: 'Trap bar', kind: 'trap' },
];

/** The answer once shared by every cable station (W4cable): what a station not answered on its own uses. */
const SHARED_CABLE = 'cable_station';
const CABLE_PREFIX = `${SHARED_CABLE}:`;

export const GROUP_TITLES: Record<WeightGroup, string> = {
  bars: 'Bars',
  plate_machines: 'Plate loaded machines',
  stacks: 'Weight stacks and cables',
};

function barText(entry: EquipmentWeight | undefined, saved: number | null, gym: Gym): string | null {
  if (entry?.kind === 'plates_only') return 'Plates only';
  const v = entry && entry.value !== null ? entry.value : saved;
  if (v === null || v === undefined) return null;
  return v === 0 ? 'Plates only' : formatWeight(v, gym.unit);
}

function machineText(entry: EquipmentWeight | undefined, gym: Gym): string | null {
  if (!entry) return null;
  if (entry.kind === 'plates_only') return 'Plates only';
  if (entry.value === null) return null;
  if (entry.kind === 'stack_step') return `Goes up by ${formatWeight(entry.value, gym.unit)}`;
  return `Starts at ${formatWeight(entry.value, gym.unit)}`;
}

/**
 * Every row of one gym's Equipment weights screen, bars first, then plate machines and stacks by name.
 * `nameOf`: an exercise's name from its id (undefined when unknown: the id is shown as it is).
 */
export function equipmentWeightRows(gym: Gym, nameOf: (exerciseId: string) => string | undefined): WeightRow[] {
  const answers = gym.equipmentWeights ?? {};
  const horns = gym.machineHorns ?? {};
  const has = new Set<string>(gym.equipment);
  const bars: WeightRow[] = [];
  for (const b of BARS) {
    const value = barText(answers[b.id], gym.bars?.[b.bar] ?? null, gym);
    if (value === null && !(b.has && has.has(b.has))) continue;
    bars.push({ id: b.id, name: b.name, kind: b.kind, group: 'bars', value });
  }
  const barIds = new Set(BARS.map((b) => b.id));
  const ids = new Set([...Object.keys(answers), ...Object.keys(horns)].filter((id) => !barIds.has(id)));
  const machines: WeightRow[] = [];
  for (const id of ids) {
    const entry = answers[id];
    if (entry?.kind === 'bar_weight') continue; // a bar answer only belongs to the bars above
    const cable = id === SHARED_CABLE || id.startsWith(CABLE_PREFIX);
    const stack = entry ? entry.kind === 'stack_step' : cable;
    const exerciseId = id.startsWith(CABLE_PREFIX) ? id.slice(CABLE_PREFIX.length) : id;
    const name = id === SHARED_CABLE ? 'Other cable stations' : (nameOf(exerciseId) ?? exerciseId);
    const row: WeightRow = { id, name, kind: stack ? 'stack' : 'plate_machine', group: stack ? 'stacks' : 'plate_machines', value: machineText(entry, gym) };
    if (!stack) row.horns = horns[id] ?? null;
    machines.push(row);
  }
  machines.sort((a, b) => (a.group === b.group ? a.name.localeCompare(b.name) : a.group === 'plate_machines' ? -1 : 1));
  return [...bars, ...machines];
}

/** "Loads on one side" or "Loads on both sides" for a plate machine row; null when not answered. */
export function sidesText(horns: 1 | 2 | null | undefined): string | null {
  return horns === 1 ? 'Loads on one side' : horns === 2 ? 'Loads on both sides' : null;
}
