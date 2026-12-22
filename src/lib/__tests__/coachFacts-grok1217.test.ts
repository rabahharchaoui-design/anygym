import { describe, expect, it } from 'vitest';
import { COACH_FACTS, moveFactsOf } from '../../data/coachFacts';
import { GENERATOR_DEPS } from '../../data/generator';
import { profileFor } from '../../data/order';
import { QUICK_DEPS } from '../../data/quick';
import { aboutNote } from '../coachFacts';
import { withNotes } from '../quickNotes';
import type { QuickItem } from '../quick';

const about = (id: string) => aboutNote(COACH_FACTS, profileFor(id), moveFactsOf(id));

describe('Grok Dec 17: coach facts fit the move', () => {
  it('does not describe external weights or still knees on bodyweight favorites', () => {
    for (const id of ['Pushups', 'Bodyweight_Squat', 'Handstand_Push-Ups', 'Single_Leg_Glute_Bridge', 'Incline_Push-Up', 'Butt_Lift_Bridge']) {
      const note = about(id);
      expect(`${note.why} ${note.more}`, id).not.toMatch(/\bweight\b|knees barely move/i);
    }
  });

  it('uses a plain first note for a bodyweight chest press, while retaining the loaded note', () => {
    const item = (id: string): QuickItem => ({ id, slot: id, origin: id, name: GENERATOR_DEPS.name(id), pattern: profileFor(id).pattern, sets: 3, reps: 10, restSec: 60, why: '' });
    expect(withNotes([item('Pushups')], QUICK_DEPS)[0]!.fact).toBe('first-plain');
    expect(withNotes([item('Barbell_Bench_Press_-_Medium_Grip')], QUICK_DEPS)[0]!.fact).toBe('first-chest');
  });
});
