// PLAN SWAP1: the live workout's side of a swap's numbers. Replace (and a previewed plan day's swaps)
// give the swapped-in move the generator's reps or hold and rest for it (lib/swapPrescription.ts); the
// row keeps what is left of the slot's sets, because Finish counts the slot's sets (never changed here).
import { DECK_SWAP_DATA } from '../../data/patterns';
import { profileFor } from '../../data/order';
import type { WorkoutEntry } from '../../lib/planWorkout';
import { rxLine } from '../../lib/swapEntry';
import { swapPrescription, type RxPerson, type SlotNumbers } from '../../lib/swapPrescription';

const DEPS = { data: DECK_SWAP_DATA, profile: (id: string) => profileFor(id) };

const numbersOfEntry = (e: WorkoutEntry): SlotNumbers => ({ sets: e.sets, ...(e.reps !== undefined ? { reps: e.reps } : {}), ...(e.seconds !== undefined ? { seconds: e.seconds } : {}), restSec: e.restSec });

/** The rule liveEntries asks (null: the slot's numbers stay). No goal answered: no honest answer, the slot's stay. */
export function swapRxOf(person: RxPerson | null): ((slot: WorkoutEntry, id: string) => SlotNumbers | null) | undefined {
  if (!person?.goals.length) return undefined;
  return (slot, id) => {
    const rx = swapPrescription(person, DEPS, slot.exerciseId, numbersOfEntry(slot), id, { sets: 'slot', grouped: slot.kind === 'pair' });
    return rx.from === 'generator' ? rx : null;
  };
}

/** A Replace card's "8 to 10 reps · 90 s rest" for `id` in this slot. Undefined: nothing sure to say. */
export function choiceLine(rxOf: ReturnType<typeof swapRxOf>, slot: WorkoutEntry | undefined, id: string, eachSide: boolean): string | undefined {
  if (!slot) return undefined;
  const n = (id === slot.exerciseId ? null : rxOf?.(slot, id)) ?? numbersOfEntry(slot);
  if (n.reps === undefined && n.seconds === undefined) return undefined;
  return rxLine(n, eachSide);
}
