// A pending row's draft (lib/drafts.ts stores them): the type alone, split from drafts.ts (PLAN SV1).
import type { Load, Unit } from '../db/types';
import type { Stopwatch } from './timer';

export type Draft = {
  /** Id the set will be logged with (double tap safe across a reload). */
  id: string;
  load: Load | null;
  /** Plates per side on a bar or machine horn, kept even while the bar weight is unknown. */
  plates?: number[];
  /**
   * The unit the weight was picked in (PLAN 1.7i), kept even while the base weight is unknown
   * (load null, plates only). A draft in another unit than the gym's is never rebuilt in the new
   * unit: it stays as picked until the user picks again.
   */
  unit?: Unit;
  reps?: number;
  /** Timed rows (PLAN 1.7c): the hold typed or kept for this row. */
  seconds?: number;
  /** Set type picked on the set number (PLAN 1.7c): normal, warmup, drop or failure. */
  type?: 'normal' | 'warmup' | 'drop' | 'failure';
  watch?: Stopwatch;
  /** Edit count: a Log set write clears only the version it submitted, never newer edits (PLAN 1.10d). */
  rev?: number;
  /**
   * The version handed to Log set (PLAN 1.7h), stored before the write starts. Set while the write
   * runs and after it failed; gone once it landed (the draft is used up) or the user discarded it.
   */
  submitted?: number;
  /** PLAN 3.2c (additive): the submission's own operation id, new for every tap or retry; "Finish without it" discards only that operation. */
  op?: string;
  /**
   * The row was turned into a warm up (ux-critic gate 2): it drops the prefilled working target,
   * so only what the user set by hand (`own`) shows; the rest is empty until they set it.
   */
  noTarget?: true;
  /** What the user set by hand on this row (a weight pick or LAST TIME copy, the reps stepper). */
  own?: { load?: true; reps?: true };
  /** PLAN 2.0l (additive): the user changed this row's reps (the stepper or a LAST TIME copy). */
  repsEdited?: true;
  /**
   * The "Loaded with" the weight was picked under (PLAN 2.0k), kept even while the base weight is
   * unknown (load null, plates only): a pick is never rebuilt under another load kind.
   */
  pickKind?: Load['kind'];
  /**
   * PLAN 3.8 (SPEC 15, additive): a warm up the coach added before the first big lift. While it is a
   * warm up still to do it is a row of its own, beyond the planned sets; it never uses one up.
   */
  auto?: true;
  /**
   * PLAN 3.8b (bughunt 1108-0142 #7, additive): the gym the lifter was at when Log was tapped. It travels
   * unchanged through the journal and the saved set, so a gym switch before the write lands never
   * re-homes the set.
   */
  gymId?: string;
  /**
   * PLAN SV1 (additive): exactly what the ✓ submitted (weight, reps or hold, set type, gym), stored
   * with the `submitted` mark. Edits made after the ✓ change the row's values (and its revision) but
   * never this: Retry saves what was submitted, and the edits become the next row once it lands.
   */
  sent?: Sent;
  /**
   * PLAN SV2 (additive): the fingerprints (lib/submission.ts) of what this row held before its later
   * edits under the same id, newest last and bounded (draftLineage.ts). Its Log set write keeps them in
   * the receipt, so a stale copy of an earlier edit is proven superseded, never logged again.
   */
  ancestors?: string[];
};

/** What a ✓ submitted (Draft.sent). */
export type Sent = Pick<Draft, 'load' | 'plates' | 'unit' | 'reps' | 'seconds' | 'type' | 'gymId'> & { /** When the ✓ was tapped (sent.ts tapStamp). */ at?: number };
