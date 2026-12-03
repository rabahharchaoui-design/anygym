// What a ✓ submitted, and what Retry saves (PLAN SV1, weights audit 1127 #1). Pure: no Dexie, no React.
//
// A submission is fixed the moment the ✓ is tapped: Draft.sent holds its weight, reps or hold, set
// type and gym, next to the `submitted` revision mark. The user may edit the row while its write runs
// or after it failed (the row's values and revision move on); Retry still saves exactly `sent` at the
// submitted revision. Once that lands, reconciliation (setTable.reconcileRows) sees the newer
// revision and keeps the edits as the next row, as it does for an edit made during a write that
// landed. A new ✓ on the row is a new submission of what it shows (a confirmed correction).
// A mark stored before SV1 has no `sent`: Retry then saves the row's values, as it always did.
import type { Draft, Sent } from './draftTypes';

const KEYS = ['load', 'plates', 'unit', 'reps', 'seconds', 'type', 'gymId'] as const;

let lastTap = 0;
/** When a ✓ was tapped: Date.now(), strictly increasing in this app run, so taps in one ms keep their order. */
export const tapStamp = (): number => (lastTap = Math.max(Date.now(), lastTap + 1));

/** The submission part of a draft's values, to store as Draft.sent. */
export function sentOf(d: Draft): Sent {
  const out: Sent = { load: d.load };
  for (const k of KEYS) if (k !== 'load' && d[k] !== undefined) (out as Record<string, unknown>)[k] = d[k];
  return out;
}

const num = (v: unknown) => v === undefined || (typeof v === 'number' && Number.isFinite(v));

/** A stored `sent` that is whole (read from storage, so checked): else null. */
function validSent(v: unknown): Sent | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Record<string, unknown>;
  if (s.load !== null && !(typeof s.load === 'object' && typeof (s.load as { total?: unknown }).total === 'number')) return null;
  if (!num(s.reps) || !num(s.seconds)) return null;
  if (s.plates !== undefined && !(Array.isArray(s.plates) && s.plates.every((p) => typeof p === 'number'))) return null;
  if (s.unit !== undefined && s.unit !== 'lb' && s.unit !== 'kg') return null;
  if (s.type !== undefined && !['normal', 'warmup', 'drop', 'failure'].includes(s.type as string)) return null;
  if (s.gymId !== undefined && typeof s.gymId !== 'string') return null;
  if (!num(s.at)) return null;
  return s as Sent;
}

/**
 * Retry of a failed row (useLogRow Try again, rowLog.retryFailed), with a new operation id `op`:
 * `stored` is the row's draft to keep (its values and revision as they are, the mark unchanged), and
 * `payload` what the write saves: exactly what was submitted, at the submitted revision. A mark from
 * before SV1 (no `sent`) submits the row's current values at its current revision, as before.
 */
export function retrySubmission(now: Draft, op: string): { stored: Draft; payload: Draft } {
  const sent = now.submitted !== undefined ? validSent(now.sent) : null;
  if (!sent) {
    const stored: Draft = { ...now, submitted: now.rev ?? 0, op };
    stored.sent = { ...sentOf(stored), at: tapStamp() };
    return { stored, payload: stored };
  }
  const { load: _l, plates: _p, unit: _u, reps: _r, seconds: _s, type: _t, gymId: _g, ...rest } = now;
  const { at: _at, ...values } = sent; // the tap time stays in `sent` (rowLog setOf reads it there)
  return { stored: { ...now, op }, payload: { ...rest, ...values, op, rev: now.submitted } };
}
