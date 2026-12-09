// PLAN SV2: a draft's lineage (Draft.ancestors), the fingerprints of what the row held before its
// later edits under the same id. Its Log set write keeps them in the receipt (db/workoutSets.ts), so
// reconcileRows can prove a stale copy of an earlier edit superseded instead of logging it again.
import type { Draft } from './draftTypes';
import { draftFp } from './reconcileRows';

/** Most earlier payloads kept per row (the oldest go first): a stale copy older than these stays a row. */
export const MAX_ANCESTORS = 16;

/**
 * `next` as it is stored over `before` (the row's draft until now): an edit of the same row (same id,
 * newer revision) that changed the payload adds the earlier payload to the lineage. A new id starts
 * without one (a new set).
 */
/** A stored lineage as a list of fingerprints (anything else in it is ignored, never fatal to the draft). */
const fpsOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

export function withLineage(before: Draft | undefined, next: Draft): Draft {
  if (!before) return next;
  const past = before.id === next.id ? draftFp(before) : null;
  const prior = before.id === next.id ? [...fpsOf(before.ancestors), ...fpsOf(next.ancestors)] : [];
  const changed = (next.rev ?? 0) > (before.rev ?? 0) && past !== null && past !== draftFp(next);
  const all = changed ? [...prior, past] : prior;
  const lineage = all.filter((fp, i) => all.lastIndexOf(fp) === i).slice(-MAX_ANCESTORS);
  const { ancestors: _was, ...bare } = next;
  return lineage.length ? { ...bare, ancestors: lineage } : bare;
}
