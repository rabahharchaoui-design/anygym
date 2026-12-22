// PLAN SWAP1: a workout row with a swapped-in move's own numbers (lib/swapPrescription.ts). The row's
// set count is the caller's (what is left of the slot); the reps or hold, the rest and the words follow
// the move. Pure.
import { amountText, setsText, type ItemTarget } from './plans';
import type { WorkoutEntry } from './planWorkout';
import type { SlotNumbers } from './swapPrescription';

/** A Replace card's "8 to 10 reps · 90 s rest": the move's own amount and rest (the row keeps the slot's sets). */
export function rxLine(n: SlotNumbers, eachSide = false): string {
  const amount = amountText({ ...(n.reps !== undefined ? { reps: n.reps } : {}), ...(n.seconds !== undefined ? { seconds: n.seconds } : {}) }, eachSide);
  return n.restSec > 0 ? `${amount} · ${n.restSec} s rest` : amount;
}

/** `e` with the reps or hold and rest of `n`, its lines written again in the same style as before. */
export function withNumbers(e: WorkoutEntry, n: SlotNumbers): WorkoutEntry {
  const t: ItemTarget = { sets: e.sets, ...(n.reps !== undefined ? { reps: n.reps } : {}), ...(n.seconds !== undefined ? { seconds: n.seconds } : {}) };
  // The row's own style: the day list's "4 sets × 8 to 12 reps · 90 s rest", or Quick's bare "3 sets × 10 to 15".
  const repsWord = e.line !== e.setsText && /\breps\b/.test(e.line);
  const restWords = / s rest$/.test(e.line);
  const out: WorkoutEntry = {
    ...e,
    restSec: n.restSec,
    setsText: setsText(t),
    line: `${setsText(t, repsWord)}${restWords ? ` · ${n.restSec} s rest` : ''}`,
    amount: amountText(t, e.eachSide),
  };
  delete out.reps;
  delete out.seconds;
  if (t.reps !== undefined) out.reps = t.reps;
  if (t.seconds !== undefined) out.seconds = t.seconds;
  // The plan's stated rest was the old move's; the new move's rest is now the one stated.
  if (n.restSec > 0) out.statedRest = n.restSec;
  else delete out.statedRest;
  // A weekly table's week numbers were the old move's (SPEC 6 rule 6): the new move uses its range.
  delete out.prescription;
  return out;
}
