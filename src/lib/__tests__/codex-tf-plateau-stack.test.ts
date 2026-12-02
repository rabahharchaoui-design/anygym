import { describe, expect, it } from 'vitest';
import { plateauOf } from '../coach/recovery';
import { stackLoad } from '../load';
import { lift, nov, NOW, sess } from './coach/fixtures';

// SPEC 15 and PLAN 3.8: Hard twice at the same resistance is a plateau;
// weights audit MAJOR 8: stack pin comparisons and explanations omit add-ons.
const stackLift = (latestPin: number, latestAdded: number, previousPin: number, previousAdded: number) => lift({
  exerciseId: 'lat-pulldown', name: 'Lat pulldown', pattern: 'vertical pull',
  sessions: [
    sess(nov(10), [8], stackLoad(latestPin, 'lb', latestAdded), [8, 12], 'hard'),
    sess(nov(7), [8], stackLoad(previousPin, 'lb', previousAdded), [8, 12], 'hard'),
  ],
});

describe('stack resistance in plateau advice', () => {
  // Fixed in PLAN R7 (6): plateauOf ignores stack resistance, so a raised add-on weight is called a plateau.
  it('does not call increased resistance a plateau when the pin stays the same', () => {
    expect(plateauOf(stackLift(100, 50, 100, 25), NOW)).toBeNull();
  });

  // Fixed in PLAN R7 (6): the same total resistance with a different pin and add-on split is not recognized.
  it('recognizes the same resistance with different pin and add-on combinations', () => {
    expect(plateauOf(stackLift(100, 50, 125, 25), NOW)?.action.kind).toBe('lighter');
  });

  // Fixed in PLAN R7 (6): the plateau text uses the pin alone instead of the full resistance.
  it('explains a genuine plateau using the full resistance', () => {
    expect(plateauOf(stackLift(100, 50, 100, 50), NOW)?.text)
      .toBe('Lat pulldown felt hard twice in a row at 150 lb.');
  });
});
