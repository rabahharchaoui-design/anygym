// Open bug Dec 10 (Grok honesty 1210-0348, no bad data): a coach fact about a pairing ("one of each")
// shows only when the workout really pairs those two kinds of lift. Hips-first (a hinge, a glute lift,
// a press) has no squat, so the glute lift never says "Squats lean on the front of your legs...".
import { describe, expect, it } from 'vitest';
import { COACH_FACTS, FACT_FILE, moveFactsOf } from '../../data/coachFacts';
import { profileFor } from '../../data/order';
import { notesFor, roleAt, validateFacts, type NoteItem } from '../coachFacts';
import { PATTERNS } from '../swap';

// The move's facts as the app passes them (QUICK_DEPS.moveFactsOf): a fact about weight needs a loaded move.
const item = (id: string): NoteItem => ({ profile: profileFor(id), move: moveFactsOf(id) });
const notes = (ids: string[]) => notesFor(COACH_FACTS, ids.map(item));

describe('pairing facts only where the workout has the pair', () => {
  it('hips first (hinge, glute lift, press): the glute lift is a second angle but never claims a squat', () => {
    const items = ['Romanian_Deadlift', 'Barbell_Hip_Thrust', 'Standing_Military_Press'].map(item);
    expect(roleAt(items, 1)).toMatchObject({ role: 'angle', earlier: 'hinge' });
    const all = notes(['Romanian_Deadlift', 'Barbell_Hip_Thrust', 'Standing_Military_Press']);
    for (const n of all) expect(`${n.why} ${n.more}`).not.toMatch(/squat/i);
    expect(all[1]!.fact).not.toBe('angle-legs');
  });

  it('a squat then a hinge (or the other way) keeps the one-of-each fact', () => {
    expect(notes(['Barbell_Squat', 'Romanian_Deadlift'])[1]!.fact).toBe('angle-legs');
    expect(notes(['Barbell_Deadlift', 'Leg_Press'])[1]!.fact).toBe('angle-legs');
  });

  it('two squats are not one of each', () => {
    expect(notes(['Barbell_Squat', 'Leg_Press'])[1]!.fact).not.toBe('angle-legs');
  });

  it('a row then a pull from overhead says one of each; two rows do not', () => {
    expect(notes(['Bent_Over_Barbell_Row', 'Wide-Grip_Lat_Pulldown'])[1]!.fact).toBe('angle-back');
    const rows = notes(['Bent_Over_Barbell_Row', 'Seated_Cable_Rows']);
    if (roleAt(['Bent_Over_Barbell_Row', 'Seated_Cable_Rows'].map(item), 1).role === 'angle') expect(rows[1]!.fact).not.toBe('angle-back');
    expect(rows[1]!.more).not.toMatch(/one of each/i);
  });

  it('the file is valid and the checker catches a bad pairing', () => {
    expect(validateFacts(FACT_FILE, PATTERNS)).toEqual([]);
    const bad = validateFacts({ version: 1, facts: [...COACH_FACTS, { id: 'x-y', role: 'angle', patterns: ['squat'], pairs: ['squat', 'hinge'], line: 'Fine', more: 'One. Two.' }] }, PATTERNS);
    expect(bad.join()).toMatch(/pairs/);
  });
});
