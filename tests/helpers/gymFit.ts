// What a gym cannot do, by the app's own rule: each exercise's needs from the shipped data against the gym's kit.
import { readFileSync } from 'node:fs';
import type { GymKit } from '../../src/lib/picker';
import { supports, type Requires } from '../../src/lib/swap';

type File = { planExercises: Record<string, { requires: Requires | null }>; patterns: Record<string, { candidates: { id: string; requires: Requires | null }[] }> };
const FILE = JSON.parse(readFileSync('data/patterns.json', 'utf8')) as File;
const needsOf = (id: string): Requires | null =>
  FILE.planExercises[id]?.requires ?? Object.values(FILE.patterns).flatMap((p) => p.candidates).find((c) => c.id === id)?.requires ?? null;

/** The exercises here that this gym has not the gear for, or whose needs the data does not know. */
export const cannotDo = (ids: readonly string[], gym: GymKit): string[] =>
  ids.filter((id) => {
    const needs = needsOf(id);
    return !needs || !supports(needs, gym);
  });
