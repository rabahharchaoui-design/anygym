// The set table of the exercise view (PLAN 1.7c, SPEC 20.2, 21.1). Pure: no Dexie, no React.
// Rows are the exercise's logged sets in order, then the sets still to do, ALREADY FILLED:
//   a row's own draft (the user changed it) → the engine's target for that set (progress().perSet)
//   → the last set logged in this workout (rebuilt on today's equipment) → the engine's next load
//   → a load that is certain without asking (just you, a hold) → empty (the first tap asks).
// No weight math here: every Load comes from load.ts through the callbacks the screen passes.
// Set types, reconciling with committed writes and the cells' words live in their own files
// (setTypes.ts, reconcileRows.ts, setTableWords.ts) and are re-exported here for the callers.
import type { Load, SetKind, Unit } from '../db/types';
import type { Draft } from './drafts';
import type { PastSet, Progression, SetLine } from './progression';
import { newId as newOp } from '../db/ids';
import { sentOf, tapStamp } from './sent';
import { isAutoWarmUp, type SetType } from './setTypes';
export * from './setTypes';
export * from './reconcileRows';
export * from './setTableWords';

/**
 * Draft key of a pending row (PLAN 1.7h): `${exerciseId}@${slot}`, slot 0 = the first row still to
 * do. Slots count pending rows only, so deleting or putting back a logged set never moves a draft
 * away from its row; the row's own draft id is its stable identity (and the id it is logged with).
 */
/** The highest pending row slot read from storage or a backup (PLAN 2.0f). */
export const MAX_ROW_SLOT = 200;
export const rowKey = (exerciseId: string, slot: number) => `${exerciseId}@${slot}`;

/** Before 1.7h a row draft was keyed by its 0 based set number, logged sets included. */
export const legacyRowKey = (exerciseId: string, index: number) => `${exerciseId}#${index}`;

/** The exercise's pending row drafts by slot, from a workout's drafts; trailing empty slots dropped. */
export function slotsOf(drafts: ReadonlyMap<string, Draft>, exerciseId: string): Array<Draft | null> {
  const prefix = `${exerciseId}@`;
  const out: Array<Draft | null> = [];
  for (const [k, d] of drafts) {
    if (!k.startsWith(prefix)) continue;
    const slot = Number(k.slice(prefix.length));
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_ROW_SLOT) continue;
    while (out.length <= slot) out.push(null);
    out[slot] = d;
  }
  return out;
}

/** The draft writes (key → draft, null = clear) that turn `before` into `after`. */
export function slotChanges(exerciseId: string, before: ReadonlyArray<Draft | null>, after: ReadonlyArray<Draft | null>): Map<string, Draft | null> {
  const out = new Map<string, Draft | null>();
  for (let j = 0; j < Math.max(before.length, after.length); j++) {
    const a = after[j] ?? null;
    if (a !== (before[j] ?? null)) out.set(rowKey(exerciseId, j), a);
  }
  return out;
}

/**
 * PLAN 2.2d "Remove set" on a row still to do: its slot goes and the slots below move up one, so
 * every other row keeps what it showed. Nothing else changes.
 */
export function dropSlot(slots: ReadonlyArray<Draft | null>, at: number): Array<Draft | null> {
  return slots.filter((_, j) => j !== at);
}

/**
 * The Undo of dropSlot: the removed draft back at its own slot. Storage drops trailing empty slots,
 * so the list may be shorter than `at`: it is padded with untouched rows (null) first, never moved to
 * an earlier row (Codex 2.2d #1).
 */
export function insertSlot(slots: ReadonlyArray<Draft | null>, at: number, draft: Draft | null): Array<Draft | null> {
  const out = [...slots];
  const to = Math.max(0, at);
  while (out.length < to) out.push(null);
  out.splice(to, 0, draft);
  return out;
}

/**
 * Before a row is removed (Codex 2.2d #2): every row from it down keeps exactly what it shows. Rows
 * with no draft show their set's target by position, so they get a draft of their values as shown
 * (rowDraft: nothing marked as picked by hand); stored drafts keep their ids and every field.
 */
export function materializeFrom(slots: ReadonlyArray<Draft | null>, rows: readonly PendingRow[], from: number, slotOfRow: (r: PendingRow) => number, newId: () => string): Array<Draft | null> {
  const out = [...slots];
  for (const r of rows) {
    const j = slotOfRow(r);
    if (j < from) continue;
    while (out.length <= j) out.push(null);
    if (!out[j]) out[j] = rowDraft(r, newId());
  }
  return out;
}

/** What a Log set write stores: the row's values at the tap. */
export type RowValues = { load: Load; reps?: number; seconds?: number; type: SetType; /** PLAN 3.8b: the gym the lifter was at when Log was tapped. */ gymId?: string };

/**
 * Before a Log set write of pending slot `slot` (PLAN 1.7h): the rows above it keep what they
 * show (rows with no draft get one with their values), and the row's id, values and version are
 * stored with its `submitted` mark. Returns the new slots and the submitted draft.
 */
export function markSubmitted(
  slots: ReadonlyArray<Draft | null>,
  rows: readonly PendingRow[],
  slot: number,
  values: RowValues,
  newId: () => string,
): { slots: Array<Draft | null>; draft: Draft } {
  const out = [...slots];
  while (out.length <= slot) out.push(null);
  for (let j = 0; j < slot; j++) if (!out[j] && rows[j]) out[j] = rowDraft(rows[j]!, newId());
  const base = out[slot] ?? { id: newId(), load: values.load };
  const draft: Draft = { ...base, load: values.load, plates: values.load.perSide ?? base.plates ?? [], unit: values.load.unit, type: values.type, submitted: base.rev ?? 0, op: newOp() };
  for (const k of ['reps', 'seconds'] as const) delete draft[k];
  if (values.reps !== undefined) draft.reps = values.reps;
  if (values.seconds !== undefined) draft.seconds = values.seconds;
  if (values.gymId !== undefined && base.submitted === undefined) draft.gymId = values.gymId; // a recheck keeps its gym (3.6w)
  out[slot] = Object.assign(draft, { sent: { ...sentOf(draft), at: tapStamp() } }); // exactly what this ✓ submits (PLAN SV1, lib/sent.ts)
  return { slots: out, draft };
}

export type PendingRow = {
  /** 0 based set number. */
  index: number;
  /** What the ✓ logs; null = nothing loadable picked yet (the weight cell asks). */
  load: Load | null;
  /** Plates per side on a bar or horn, kept while the base weight is unknown ("40 + bar"). */
  plates: number[];
  reps?: number;
  seconds?: number;
  type: SetType;
  /** What this set was last workout: from the last workout's complete sets (warm ups included). */
  lastTime?: SetLine | PastSet;
  /** True when the user changed this row (its draft). */
  edited: boolean;
  /**
   * The row's own pick, kept as it was because it cannot be used here now (PLAN 1.7i): picked in
   * the other unit, or with a plate that is turned off. `load` is then null (nothing is logged)
   * until the user picks again; the cell shows this pick with its unit.
   */
  kept?: KeptPick;
};

export type KeptPick = { why: 'unit' | 'plate'; load: Load | null; plates: number[]; unit: Unit };

export type BuildInput = {
  /** Rows in the table: the plan's sets (or the quick default), more if more were logged or added. */
  count: number;
  /** Sets already logged for this exercise in this workout, logged order. */
  logged: ReadonlyArray<{ reps?: number; seconds?: number; load?: Load }>;
  /**
   * How many of `logged` count toward the planned sets (PLAN 1.7j: warm ups on a normal lift do
   * not), so the first row still to do gets the target of the first planned set not done yet.
   * Default: every logged set.
   */
  workLogged?: number;
  progression: Progression | undefined;
  draftOf: (index: number) => Draft | null;
  /** Rebuilds a picked load on today's equipment (exerciseLoad.currentLoad): null when not loadable. */
  /** `pickKind`: the load kind a draft's weight was picked under (PLAN 2.0k), when it says. */
  rebuild: (picked: Load | null, plates: readonly number[], pickKind?: Load['kind']) => Load | null;
  /** An earlier load made again here (exerciseLoad.prefillLoad), or null. */
  carry: (prev: Load | undefined) => Load | null;
  /** A load certain without asking (bodyweight, a hold), else null. */
  certain: Load | null;
  /** Today's unit (the gym's). */
  unit?: Unit;
  /** Why a row's own draft cannot be used here now (exerciseLoad.pickProblem), else null. */
  stale?: (d: Draft) => 'unit' | 'plate' | null;
  /** Reps when nothing else says (the bottom of the plan's range, else the quick default). */
  defaultReps?: number;
  /** The plan's hold for timed rows, if it gives one. */
  planSeconds?: number;
  defaultType: SetType;
  /**
   * The last workout's sets exactly as done, in order, warm ups and drops included (PLAN 1.7c), so
   * LAST TIME lines up row by row. Without it the progression's working sets are used.
   */
  lastSets?: readonly PastSet[] | null;
};

/**
 * LAST TIME of a logged row (3.5d): by work set number, nothing on a warm up. `loggedKinds` are the
 * kinds of the sets logged this workout, in order.
 */
export function loggedLastTime(lastSets: readonly PastSet[] | null | undefined, loggedKinds: ReadonlyArray<SetKind>, i: number): PastSet | undefined {
  if (!lastSets || loggedKinds[i] === 'warmup') return undefined;
  let n = 0;
  for (let j = 0; j < i; j++) if (loggedKinds[j] !== 'warmup') n++;
  return lastSets.filter((s) => s.kind !== 'warmup')[n];
}

/** The rows still to do, filled as described at the top of this file. */
export function pendingRows(input: BuildInput): PendingRow[] {
  const { count, logged, progression, draftOf, rebuild, carry, certain } = input;
  const perSet = progression?.perSet ?? [];
  const lastLogged = logged[logged.length - 1];
  const shift = logged.length - Math.min(logged.length, Math.max(0, input.workLogged ?? logged.length));
  // "Just you" or a hold only when no history asks for a weight it cannot give here (PLAN 1.7j:
  // weighted dips last time in lb never become an unweighted row in a kg gym).
  const historyBlocks = !!progression?.lastTime && !progression.next.load;
  const out: PendingRow[] = [];
  // PLAN 3.8: the coach's warm ups still to do are rows of their own, so the working rows after them
  // take the targets of the planned sets they are (never shifted by a warm up).
  let autoAhead = 0;
  const lastWork = (input.lastSets ?? []).filter((s) => s.kind !== 'warmup');
  let workSeen = (logged as ReadonlyArray<{ kind?: SetKind }>).filter((s) => s.kind !== 'warmup').length;
  for (let i = logged.length; i < count; i++) {
    const d = draftOf(i);
    const auto = isAutoWarmUp(d);
    const target = perSet[i - shift - autoAhead]?.target ?? perSet[perSet.length - 1]?.target;
    const asWarm = auto || d?.type === 'warmup';
    // 3.5d: last time lines up by WORK set number; a warm up row shows nothing (–). Counting by how
    // many sets are done (3.8) pushed every row off its own set once warm up rows existed.
    const lastTime = asWarm
      ? undefined
      : input.lastSets !== undefined
        ? lastWork[workSeen]
        : (perSet[workSeen]?.lastTime ?? progression?.lastTime?.sets[workSeen]);
    if (!asWarm) workSeen++;
    if (auto) autoAhead++;
    let load: Load | null;
    let plates: number[];
    let kept: KeptPick | undefined;
    if (d?.noTarget && !d.own?.load) {
      // A warm up row the user has not picked a weight for: empty (never the working target).
      load = null;
      plates = [];
    } else if (d) {
      plates = d.plates ?? d.load?.perSide ?? [];
      const why = input.stale?.(d) ?? null;
      if (why) {
        // Kept exactly as picked, never turned into a different loggable weight (PLAN 1.7i).
        load = null;
        kept = { why, load: d.load, plates: [...plates], unit: d.load?.unit ?? d.unit ?? input.unit ?? 'lb' };
      } else if (d.load === null && plates.length === 0 && !d.own?.load) {
        // Nothing picked on this row yet (PLAN 2.0e): reps or a type changed on a row showing
        // "Pick" never turn it into the bare bar or a machine's start. Only "just you" or a hold
        // are certain without asking.
        load = historyBlocks ? null : certain;
      } else if (d.submitted !== undefined && d.load) {
        // A submitted row (its write running or failed, PLAN 2.0l): exactly the load it submits, bar
        // identity included, never rebuilt on today's equipment, so Retry saves what the row shows.
        // An explicit correction replaces the draft's load (and so this) before the next Retry.
        load = d.load;
      } else load = rebuild(d.load, plates, d.pickKind);
    } else {
      const fromTarget = target?.load ? rebuild(target.load, target.load.perSide ?? []) : null;
      load = fromTarget ?? carry(lastLogged?.load) ?? (progression?.next.load ? rebuild(progression.next.load, progression.next.load.perSide ?? []) : null) ?? (historyBlocks ? null : certain);
      plates = load?.perSide ?? [];
    }
    const reps = d?.noTarget ? (d.own?.reps ? d.reps : undefined) : (d?.reps ?? target?.reps ?? lastLogged?.reps ?? input.defaultReps);
    // A hold the plan prescribes beats last time's hold (PLAN 1.7c); last time stays in LAST TIME.
    // 3.5f round 3 (M11): never under the hold "Beat last time" names (the longer of the two).
    const aim = progression?.next.seconds;
    const planned = input.planSeconds !== undefined && aim !== undefined ? Math.max(input.planSeconds, aim) : (input.planSeconds ?? aim);
    const seconds = d?.seconds ?? planned ?? target?.seconds;
    const row: PendingRow = { index: i, load, plates, type: d?.type ?? input.defaultType, edited: !!d };
    if (kept) row.kept = kept;
    if (reps !== undefined) row.reps = reps;
    if (seconds !== undefined) row.seconds = seconds;
    if (lastTime) row.lastTime = lastTime;
    out.push(row);
  }
  return out;
}

/**
 * After logging pending row `n` while `k` sets were logged: the rows between move down one
 * place, so every row keeps what it showed. Returns the drafts to write (index → row values);
 * the logged row's own draft is cleared by the caller. Nothing moves when n === k.
 */
export function shiftAfterLog(rows: PendingRow[], k: number, n: number): Array<{ index: number; row: PendingRow }> {
  if (n <= k) return [];
  const byIndex = new Map(rows.map((r) => [r.index, r]));
  const out: Array<{ index: number; row: PendingRow }> = [];
  for (let j = k + 1; j <= n; j++) {
    const from = byIndex.get(j - 1);
    if (from) out.push({ index: j, row: { ...from, index: j } });
  }
  return out;
}

/** A row's values as a draft (to move a row that was showing its target). */
export function rowDraft(r: PendingRow, id: string): Draft {
  const d: Draft = { id, load: r.load, plates: r.plates, type: r.type };
  // An empty weight stays empty when the row moves (never rebuilt into an empty bar).
  if (r.load === null && !r.kept && r.plates.length === 0) d.noTarget = true;
  if (r.reps !== undefined) {
    d.reps = r.reps;
    if (d.noTarget) d.own = { reps: true };
  }
  if (r.seconds !== undefined) d.seconds = r.seconds;
  return d;
}

/**
 * Why a row's ✓ cannot log yet, in one plain sentence; null when it can. `baseUnknown`: the bar
 * (or a plate machine's starting weight) is not known yet, so even plates cannot make a weight.
 */
export function blockedReason(kind: Load['kind'], row: Pick<PendingRow, 'load' | 'reps' | 'seconds' | 'kept'>, liveSeconds = 0, baseUnknown = false): string | null {
  if (row.kept) return row.kept.why === 'unit' ? `Picked in ${row.kept.unit}. Pick again` : 'A plate is turned off. Pick again';
  if (row.load === null) {
    if (baseUnknown && kind === 'barbell') return 'Set the bar weight first';
    if (baseUnknown && kind === 'plate_machine') return 'Set the starting weight first';
    return 'Pick a weight';
  }
  if (kind === 'timed') return liveSeconds > 0 || (row.seconds ?? 0) > 0 ? null : 'Start the timer';
  return (row.reps ?? 0) > 0 ? null : 'Pick the reps';
}
