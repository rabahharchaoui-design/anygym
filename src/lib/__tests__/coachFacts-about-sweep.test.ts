// Open bug Dec 15 (Grok honesty audit 1214-2017, MAJOR; no bad data): the intake favorites deck called
// Leg Press a squat ("you stand back up with the weight") while its demo and cues are a seated press.
// The "about" fact is picked by movement pattern, so its sentences must be true of every move it is
// shown for. This sweep makes every card the favorites deck can show, for every movement slot, at
// many gym kinds, and checks each about line's claims against the move's own catalog entry.
import { describe, expect, it } from 'vitest';
import catalog from '../../../data/catalog.json';
import { COACH_FACTS, FACT_FILE, moveFactsOf } from '../../data/coachFacts';
import { demoFor } from '../../data/exerciseInfo';
import { GENERATOR_DEPS } from '../../data/generator';
import { profileFor } from '../../data/order';
import { SWAP_DATA } from '../../data/patterns';
import { EQUIPMENT_IDS, type EquipmentId } from '../../db/types';
import { aboutNote, validateFacts } from '../coachFacts';
import { intakeDeck } from '../intake/exerciseDeck';
import type { GymKit } from '../picker';
import { PATTERNS } from '../swap';

type CatalogRow = { id: string; equipment: string | null; instructions: string[] };
const ROWS = new Map((catalog as unknown as { exercises: CatalogRow[] }).exercises.map((e) => [e.id, e]));
const usable = (id: string) => demoFor(id) !== null;
const kit = (equipment: readonly EquipmentId[]): GymKit => ({ equipment, dumbbellRange: equipment.includes('dumbbells') ? { min: 2, max: 50, step: 2 } : null });

/** Gym kinds: nothing, everything, each gear alone, everything but each gear, and the audit's leg press gym. */
const KITS: GymKit[] = [
  kit([]),
  kit(EQUIPMENT_IDS),
  ...EQUIPMENT_IDS.map((g) => kit([g])),
  ...EQUIPMENT_IDS.map((g) => kit(EQUIPMENT_IDS.filter((x) => x !== g))),
  kit(['leg_press', 'cable_station', 'lat_pulldown', 'flat_bench']),
];

/** Every card id the favorites deck shows at any of the gym kinds. */
const CARDS = [...new Set(KITS.flatMap((g) => intakeDeck(g, { data: SWAP_DATA, usable }, 999)))];

/** What an about text says about how the move is done. */
const CLAIMS = {
  stand: /\bstand (back )?up\b|\bstand tall\b|\brise onto your toes\b/i,
  pullToChest: /\bpull the weight down toward your chest\b/i,
  overhead: /\boverhead\b/i,
  hinge: /\bfold at the hips\b/i,
  platform: /\bplatform\b|\bthe pad\b/i,
};
/** What the move's catalog entry says (its first instruction sets the body's position). */
function done(id: string) {
  const row = ROWS.get(SWAP_DATA.sameAs(id)) ?? ROWS.get(id);
  const first = row?.instructions[0] ?? '';
  const all = row?.instructions.join(' ') ?? '';
  return {
    known: !!row,
    seatedOrLying: /\b(sit|sitting|seated|lie|lying|lay)\b/i.test(first),
    straightArms: /\b(arms straight|straight arms)\b/i.test(all),
    machine: row?.equipment === 'machine',
  };
}

describe('about lines never contradict the move (open bug Dec 15)', () => {
  it('the facts file is valid with its gear guards', () => {
    expect(validateFacts(FACT_FILE, PATTERNS, EQUIPMENT_IDS)).toEqual([]);
    const bad = validateFacts({ version: 1, facts: [...COACH_FACTS, { id: 'x-y', role: 'pair', gear: ['leg_press'], line: 'Fine', more: 'One. Two.' }] }, PATTERNS, EQUIPMENT_IDS);
    expect(bad.join()).toMatch(/x-y: gear and notFor are for about or first facts/);
    expect(validateFacts({ version: 1, facts: [...COACH_FACTS, { id: 'x-y', role: 'about', gear: ['rocket' as EquipmentId], line: 'Fine', more: 'One. Two.' }] }, PATTERNS, EQUIPMENT_IDS).join()).toMatch(/unknown gear rocket/);
  });

  it('the audit case: a leg press gym shows Leg Press as a seated press, never as a squat', () => {
    const cards = intakeDeck(kit(['leg_press', 'cable_station', 'lat_pulldown', 'flat_bench']), { data: SWAP_DATA, usable });
    expect(cards[0]).toBe('leg-press');
    for (const id of ['leg-press', 'machine-leg-press']) {
      const note = aboutNote(COACH_FACTS, { name: GENERATOR_DEPS.name(id), pattern: profileFor(id).pattern }, moveFactsOf(id));
      expect(note.fact, id).toBe('about-legpress');
      expect(`${note.why} ${note.more}`).not.toMatch(/squat|stand/i);
    }
    // A real squat keeps its squat line.
    expect(aboutNote(COACH_FACTS, { name: 'Barbell Back Squat', pattern: 'squat' }, moveFactsOf('barbell-back-squat')).fact).toBe('about-squat');
    // Unknown gear: never a sentence true of only some squats.
    expect(aboutNote(COACH_FACTS, { name: 'Mystery', pattern: 'squat' }).fact).toBe('about-plain');
  });

  it('sweeps every card at every gym kind: the claims match the catalog', () => {
    expect(CARDS.length).toBeGreaterThan(40);
    const wrong: string[] = [];
    for (const id of CARDS) {
      const p = profileFor(id);
      const note = aboutNote(COACH_FACTS, { name: GENERATOR_DEPS.name(id), pattern: p.pattern }, moveFactsOf(id));
      const text = `${note.why} ${note.more}`;
      const d = done(id);
      expect(d.known, `${id} is in the catalog`).toBe(true);
      const say = (k: keyof typeof CLAIMS) => CLAIMS[k].test(text);
      if (say('stand') && d.seatedOrLying) wrong.push(`${id} (${note.fact}): says stand, done seated or lying`);
      if (say('pullToChest') && d.straightArms) wrong.push(`${id} (${note.fact}): says pull to your chest, done with straight arms`);
      if (say('overhead') && p.pattern !== 'vertical push' && p.pattern !== 'vertical pull') wrong.push(`${id} (${note.fact}): says overhead, is ${p.pattern}`);
      if (say('hinge') && p.pattern !== 'hinge') wrong.push(`${id} (${note.fact}): says hinge, is ${p.pattern}`);
      if (say('platform') && !d.machine) wrong.push(`${id} (${note.fact}): says platform or pad, is not a machine`);
    }
    expect(wrong).toEqual([]);
  });

  it('the moves the sweep found take a true line or the plain note', () => {
    const fact = (id: string) => aboutNote(COACH_FACTS, { name: GENERATOR_DEPS.name(id), pattern: profileFor(id).pattern }, moveFactsOf(id)).fact;
    expect(fact('hyperextension-roman-chair-back-extension')).toBe('about-plain');
    expect(fact('Straight-Arm_Pulldown')).toBe('about-plain');
    expect(fact('leg-press-machine-calf-raise')).toBe('about-plain');
    expect(fact('machine-seated-calf-raise')).toBe('about-plain');
    // Their standing or hanging neighbours keep their pattern's line.
    expect(fact('Good_Morning')).toBe('about-hinge');
    expect(fact('lat-machine-wide-grip-pulldown')).toBe('about-vpull');
    expect(fact('Standing_Calf_Raises')).toBe('about-calves');
  });
});
