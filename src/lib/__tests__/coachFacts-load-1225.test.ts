// Honesty fix (Dec 25): a coach line never claims an added load the move does not have. Every fact whose
// words assume one (weight, heavy, lighter, "lift the most") carries `loaded`, and fits only a move the
// app knows is loaded (data/coachFacts.ts loadedOf: its ladder load, else its catalog equipment). Swept
// over every catalog move, ladder move and usable deck candidate, at four gyms, in every role a card
// can give it, plus every Quick card a no-equipment gym builds.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import catalog from '../../../data/catalog.json';
import { COACH_FACTS, FACT_FILE, loadedOf, moveFactsOf } from '../../data/coachFacts';
import { profileFor } from '../../data/order';
import { DECK_SWAP_DATA } from '../../data/patterns';
import { QUICK_DEPS } from '../../data/quick';
import { setDeckCandidates } from '../../data/candidateGate';
import type { EquipmentId } from '../../db/types';
import { LOAD_WORDS, aboutNote, notesFor, validateFacts, type NoteItem } from '../coachFacts';
import { GYM_TYPE_OF, presetEquipment } from '../intake/funnel';
import { equipmentPreset } from '../../db/gyms';
import { isCompound } from '../order';
import type { GymKit } from '../picker';
import { QUICK_MINUTES, buildIdeas, focusCards } from '../quick';
import { PATTERNS, requiresOf, supports, workoutIdOf } from '../swap';
import { setUsableCandidates } from './deckCandidatesFixture';


const kit = (equipment: readonly EquipmentId[]): GymKit => ({ equipment, dumbbellRange: equipment.includes('dumbbells') ? { min: 5, max: 50, step: 5 } : null });
const GYMS: Array<[string, GymKit]> = [
  ['no equipment', kit([])],
  ['bands only', kit(['resistance_bands'])],
  ['dumbbells only', kit(['dumbbells'])],
  ['full gym', { equipment: presetEquipment('full'), dumbbellRange: equipmentPreset(GYM_TYPE_OF.full, 'lb').dumbbellRange }],
];

beforeAll(async () => {
  await setUsableCandidates();
});
afterAll(() => setDeckCandidates([]));

const item = (id: string): NoteItem => ({ profile: profileFor(id), move: moveFactsOf(id) });

describe('coach lines never claim a load the move does not have', () => {
  it('the facts file passes its checker (two sentences, no unchanged-numbers swap promise, loaded words guarded)', () => {
    expect(validateFacts(FACT_FILE, PATTERNS)).toEqual([]);
  });

  it('every fact whose words assume a load is marked loaded, and the checker refuses one that is not', () => {
    for (const f of COACH_FACTS) if (LOAD_WORDS.test(`${f.line} ${f.more}`)) expect(f.loaded, f.id).toBe(true);
    const bad = { ...FACT_FILE, facts: FACT_FILE.facts.map((f) => (f.id === 'first-squat' ? { ...f, loaded: undefined } : f)) };
    expect(validateFacts(bad as typeof FACT_FILE, PATTERNS)).toEqual(['fact first-squat: words about weight need loaded']);
  });

  it('knows how the main moves are loaded', () => {
    for (const id of ['Bodyweight_Squat', 'Bodyweight_Walking_Lunge', 'Inverted_Row', 'Pullups', 'Hyperextensions_Back_Extensions', 'Plank', 'Bench_Dips', 'Lateral_Raise_-_With_Bands']) expect(loadedOf(id), id).toBe(false);
    for (const id of ['Barbell_Squat', 'Goblet_Squat', 'Dumbbell_Bench_Press', 'Leg_Press', 'Machine_Bench_Press', 'Seated_Cable_Rows', 'Side_Lateral_Raise']) expect(loadedOf(id), id).toBe(true);
  });

  it('every move at a no-equipment, bands-only, dumbbell-only and full gym, in every role', () => {
    const ladder = PATTERNS.flatMap((p) => DECK_SWAP_DATA.patterns[p].candidates.map(workoutIdOf));
    const all = [...new Set([...(catalog as { exercises: { id: string }[] }).exercises.map((e) => e.id), ...ladder])];
    const problems = new Set<string>();
    let checked = 0;
    for (const [label, gym] of GYMS) {
      const here = all.filter((id) => {
        const r = requiresOf(DECK_SWAP_DATA, id);
        return r === null || supports(r, gym);
      });
      const anchors = here.filter((id) => isCompound(profileFor(id))).slice(0, 12);
      for (const id of here) {
        if (loadedOf(id)) continue;
        const own = item(id);
        const cases: NoteItem[][] = [[own], [{ ...own, timed: true }], ...anchors.filter((a) => a !== id).flatMap((a) => [[item(a), own], [{ ...item(a), group: 0 }, { ...own, group: 0 }]])];
        const notes = [aboutNote(COACH_FACTS, own.profile, own.move), ...cases.map((c) => notesFor(COACH_FACTS, c).at(-1)!)];
        for (const n of notes) {
          checked++;
          if (LOAD_WORDS.test(`${n.why} ${n.more}`)) problems.add(`${label}: ${id}: ${n.fact}: ${n.why} | ${n.more}`);
        }
      }
    }
    expect(checked).toBeGreaterThan(3000);
    expect([...problems].sort()).toEqual([]);
  });

  it('every Quick card a no-equipment gym builds says nothing about weight on its unloaded moves', () => {
    let n = 0;
    for (const experience of ['new', '1_2y', '3y'] as const)
      for (const minutes of QUICK_MINUTES) {
        const input = { base: { goals: ['muscle' as const], gym: kit([]), experience }, minutes, recent: [] };
        const ideas = buildIdeas(input, QUICK_DEPS);
        for (const c of [...ideas.cards, ...ideas.more, ...focusCards(input, QUICK_DEPS)])
          for (const it of c.items) {
            n++;
            if (!loadedOf(it.id)) expect(`${it.why} ${it.more}`, `${c.id} ${it.id} ${it.fact}`).not.toMatch(LOAD_WORDS);
          }
      }
    expect(n).toBeGreaterThan(50);
  });
});

describe('a press is the front of the shoulders (SPEC 4.5)', () => {
  it('no press fact credits the side of the shoulders; the side is left to the raise facts', () => {
    for (const f of COACH_FACTS) {
      const t = `${f.line} ${f.more}`;
      const aboutPress = f.patterns?.some((p) => p === 'vertical push' || p === 'horizontal push') || /\bpress(es)?\b/i.test(f.line);
      if (aboutPress) expect(t, f.id).not.toMatch(/\bside (of )?(your )?shoulders?\b|\bside delts?\b|front and side/i);
    }
    expect(COACH_FACTS.find((f) => f.id === 'first-press')!.more).toMatch(/^Overhead presses train the front of your shoulders/);
  });
});
