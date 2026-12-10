// PLAN M19e: a small moment (the set logging moment, the last set's underline) plays once, from the
// time its thing first appeared on screen. A row or heading that re-mounts later (back from the list,
// a re-render) carries on from that time instead of playing again: CSS delays it by -elapsed.
// Visual only: it never decides what is saved or shown, only how far into its animation a moment is.
import type { CSSProperties } from 'react';

const seen = new Map<string, number>();
const KEEP = 200;

/** When `key` was first asked about (performance.now()). */
export function firstSeen(key: string, now = performance.now()): number {
  const at = seen.get(key);
  if (at !== undefined) return at;
  seen.set(key, now);
  // A long workout logs a few hundred sets at most: drop the oldest beyond that.
  if (seen.size > KEEP) seen.delete(seen.keys().next().value as string);
  return now;
}

/** `--moment`: ms since `key` first appeared, for `animation-delay: calc(var(--moment) * -1)`. */
export function momentStyle(key: string, now = performance.now()): CSSProperties {
  return { '--moment': `${Math.max(0, Math.round(now - firstSeen(key, now)))}ms` } as CSSProperties;
}
