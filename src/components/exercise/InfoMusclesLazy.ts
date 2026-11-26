import { lazy, type ComponentType } from 'react';
import type { MuscleMapData } from '../../lib/muscles';

// The body maps are their own chunk, fetched as soon as this module loads (the app is online then), so
// opening exercise info later, offline before the service worker took over, never asks the network.
// A failed fetch is tried again once, then shows nothing (the muscles line above still says them).
type Mod = { default: ComponentType<{ data: MuscleMapData }> };
let chunk: Promise<Mod> | null = null;
const load = () => (chunk ??= import('./InfoMuscles').catch((err: unknown) => {
  chunk = null;
  throw err;
}));
void load().catch(() => undefined);
const NONE: Mod = { default: () => null };
export const InfoMuscles = lazy((): Promise<Mod> => load().catch(() => new Promise<Mod>((r) => window.setTimeout(() => r(load().catch(() => NONE)), 1500))));
