import { createElement, lazy, useState, type ComponentType } from 'react';
import type { MuscleMapData } from '../../lib/muscles';
import { openRetry } from '../../lib/openRetry';

// The body maps are their own chunk, fetched as soon as this module loads (the app is online then), so
// opening exercise info later, offline before the service worker took over, never asks the network.
// A failed fetch is tried again once; if that fails the part shows nothing (the muscles line above
// still says them), and the next opening asks again (PLAN R4 6): a failure is never kept for the visit.
type Props = { data: MuscleMapData };
type Mod = { default: ComponentType<Props> };
let chunk: Promise<Mod> | null = null;
const load = () => (chunk ??= import('./InfoMuscles').catch((err: unknown) => {
  chunk = null;
  throw err;
}));
void load().catch(() => undefined);
const NONE: Mod = { default: () => null };
const part = openRetry<Mod>(load, NONE, (ms) => new Promise((done) => window.setTimeout(done, ms)));
let Current = lazy(part.load);

/** One lazy part per opening; a new one only after the last opening ended with nothing shown. */
export function InfoMuscles(props: Props) {
  const [Part] = useState(() => {
    if (part.stale()) Current = lazy(part.load);
    return Current;
  });
  return createElement(Part, props);
}
