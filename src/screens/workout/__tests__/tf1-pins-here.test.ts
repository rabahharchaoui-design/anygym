// TF1 A (round 2): at a gym where a machine's step is not answered, the card carries only a pin
// already logged on that machine at this gym; with the step answered, every pin on the step is fine.
import { describe, expect, it } from 'vitest';
import { makeGym } from '../../../db/gyms';
import type { Gym } from '../../../db/types';
import { loggedPins, pinIn, singleLoad, stackLoad } from '../../../lib/load';
import { currentLoad, machineIdFor, prefillLoad } from '../exerciseLoad';

const ID = 'leg-extension';
const NAME = 'Leg Extension';
const gymB = makeGym({ name: 'Gym B', type: 'full', unit: 'lb' }, 1);
const answered = (step: number): Gym => ({ ...gymB, equipmentWeights: { [machineIdFor(ID, NAME)]: { kind: 'stack_step', value: step } } });

describe('loggedPins', () => {
  it('keeps the stack pins in the gym unit only, matched however they were summed', () => {
    const pins = loggedPins([stackLoad(40, 'lb'), stackLoad(20, 'kg'), singleLoad(30, 'lb'), undefined, stackLoad(0.1 + 0.2, 'lb')], 'lb');
    expect(pinIn(pins, 40)).toBe(true);
    expect(pinIn(pins, 20)).toBe(false);
    expect(pinIn(pins, 30)).toBe(false);
    expect(pinIn(pins, 0.3)).toBe(true);
  });
});

describe('a pin carried to a gym where the step is not answered (TF1 A)', () => {
  const pin40 = stackLoad(40, 'lb');

  it('picked at gym A, never logged at gym B: not carried (the cell says Pick)', () => {
    const none = loggedPins([], 'lb');
    expect(prefillLoad(pin40, 'stack', gymB, ID, NAME, undefined, none)).toBeNull();
    expect(currentLoad(pin40, [], 'stack', gymB, ID, NAME, undefined, undefined, undefined, none)).toBeNull();
  });

  it('a raise to a pin never logged here (35 then the default step to 40): not carried', () => {
    expect(currentLoad(pin40, [], 'stack', gymB, ID, NAME, undefined, undefined, undefined, loggedPins([stackLoad(35, 'lb')], 'lb'))).toBeNull();
  });

  it('already logged on this machine at this gym: still one tap, no new question', () => {
    const here = loggedPins([stackLoad(40, 'lb')], 'lb');
    expect(prefillLoad(pin40, 'stack', gymB, ID, NAME, undefined, here)).toEqual(pin40);
    expect(currentLoad(pin40, [], 'stack', gymB, ID, NAME, undefined, undefined, undefined, here)).toEqual(pin40);
  });

  it('the step answered here: any pin on it is carried, one off it never', () => {
    const none = loggedPins([], 'lb');
    expect(currentLoad(pin40, [], 'stack', answered(10), ID, NAME, undefined, undefined, undefined, none)).toEqual(pin40);
    expect(currentLoad(stackLoad(35, 'lb'), [], 'stack', answered(10), ID, NAME, undefined, undefined, undefined, none)).toBeNull();
  });

  it('callers that pass no pins (Edit set, the picker) keep the earlier rule', () => {
    expect(currentLoad(pin40, [], 'stack', gymB, ID, NAME)).toEqual(pin40);
  });
});
