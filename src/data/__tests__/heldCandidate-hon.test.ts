// Honesty fix (Dec 23): "Side Laterals to Front Raise" left the usable set (no sure shoulder part).
// A phone that already swapped it into a workout or logged sets with it keeps working: the decks stop
// offering it, its sets keep their exercise id (nothing is rewritten), and no muscle is ever named for it.
// Approved by hand on this phone's Review, it runs as itself with its own photos and "Not sure" muscles.
import { afterEach, describe, expect, it } from 'vitest';
import { knownCandidate, setApproved, setDeckCandidates } from '../candidateGate';
import { demoFor, infoForExercise } from '../exerciseInfo';
import { exerciseNameOf } from '../importMatch';
import { musclesForCatalog } from '../muscles';
import { DECK_SWAP_DATA } from '../patterns';
import { setUsableCandidates } from '../../lib/__tests__/deckCandidatesFixture';

const ID = 'Side_Laterals_to_Front_Raise';
const inDeck = () => Object.values(DECK_SWAP_DATA.patterns).some((l) => l.candidates.some((c) => c.id === ID));

afterEach(() => {
  setDeckCandidates([]);
  setApproved([]);
});

describe('a phone that used Side Laterals to Front Raise before the fix', () => {
  it('the decks no longer offer it, and nothing about it states a muscle', async () => {
    await setUsableCandidates();
    expect(inDeck()).toBe(false);
    expect(knownCandidate(ID)).toBeUndefined();
    expect(musclesForCatalog(ID)).toBeNull();
    const info = infoForExercise(ID);
    expect(info.muscles).toBeNull();
    expect(demoFor(ID)).toBeNull();
    // History and the workout rows name it by its stored id (their fallback), never crash.
    expect(() => exerciseNameOf(ID)).not.toThrow();
  });

  it('approved by hand on this phone: its own name and photos, muscles "Not sure" (no map)', async () => {
    await setUsableCandidates();
    setApproved([ID]);
    expect(knownCandidate(ID)?.name).toBe('Side Laterals to Front Raise');
    expect(exerciseNameOf(ID)).toBe('Side Laterals to Front Raise');
    expect(musclesForCatalog(ID)).toBeNull();
    expect(infoForExercise(ID).muscles).toBeNull();
    expect(demoFor(ID)).not.toBeNull();
  });
});

describe('a phone that used Side Jackknife before the Dec 24 fix (no source steps: held)', () => {
  const JK = 'Side_Jackknife';
  it('the decks no longer offer it, it names no muscle (never "Abs"), and its name lookup does not throw', async () => {
    await setUsableCandidates();
    expect(Object.values(DECK_SWAP_DATA.patterns).some((l) => l.candidates.some((c) => c.id === JK))).toBe(false);
    expect(knownCandidate(JK)).toBeUndefined();
    expect(musclesForCatalog(JK)).toBeNull();
    expect(infoForExercise(JK).muscles).toBeNull();
    expect(demoFor(JK)).toBeNull();
    expect(() => exerciseNameOf(JK)).not.toThrow();
  });
});

describe('a phone that used an oblique crunch before the Dec 25 fix (obliques named, held)', () => {
  for (const id of ['Oblique_Crunches_-_On_The_Floor', 'Oblique_Crunches', 'Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists']) {
    it(`${id}: no longer offered, names no muscle (never "Abs"), name lookup does not throw`, async () => {
      await setUsableCandidates();
      expect(Object.values(DECK_SWAP_DATA.patterns).some((l) => l.candidates.some((c) => c.id === id))).toBe(false);
      expect(knownCandidate(id)).toBeUndefined();
      expect(musclesForCatalog(id)).toBeNull();
      expect(infoForExercise(id).muscles).toBeNull();
      expect(() => exerciseNameOf(id)).not.toThrow();
    });
  }
});

describe('a phone that used a move the Dec 26 fixes hold (no abs movement in its own words, or abs or obliques not sure)', () => {
  for (const id of ['Kettlebell_Windmill', 'Kettlebell_Figure_8', 'Kettlebell_Pass_Between_The_Legs', 'Pallof_Press_With_Rotation', 'Alternate_Heel_Touchers', 'Elbow_to_Knee']) {
    it(`${id}: no longer offered, names no muscle (never "Abs"), name lookup does not throw`, async () => {
      await setUsableCandidates();
      expect(Object.values(DECK_SWAP_DATA.patterns).some((l) => l.candidates.some((c) => c.id === id))).toBe(false);
      expect(knownCandidate(id)).toBeUndefined();
      expect(musclesForCatalog(id)).toBeNull();
      expect(infoForExercise(id).muscles).toBeNull();
      expect(infoForExercise(id).goodFor ?? '').not.toMatch(/abs/i);
      expect(() => exerciseNameOf(id)).not.toThrow();
    });
  }
});
