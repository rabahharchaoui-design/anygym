// What a choice on the never list (or the love list) stands for: the one place that says so, for new plans, a
// plan made around their answers, Up next, Replace, Quick and the coach's variation. A choice is saved by the id
// of what was tapped, and that id never changes. Often it is the swap ladders' own exercise; where it is not,
// its row in data/patterns.json says what it is (`is`: the same exercise) or which ones its name covers
// (`covers`: "Leg Curl" says neither lying nor seated, so it is both). Pure.
import { PATTERNS, workoutIdOf, type SwapData } from './swap';

/** Every key (sameAs) a saved choice stands for, its own first. */
export function keysOf(data: SwapData, id: string): string[] {
  // The catalog's own card of an exercise a row `is` ("Dumbbell Bicep Curl") covers what that row does.
  const row = data.planExercises[id] ?? Object.values(data.planExercises).find((r) => r.is === id);
  return [...new Set([id, ...(row?.is ? [row.is] : []), ...(row?.covers ?? [])].map(data.sameAs))];
}

/** The keys of everything on the never list. */
export const neverKeysOf = (data: SwapData, never: readonly string[] | undefined): Set<string> => new Set((never ?? []).flatMap((id) => keysOf(data, id)));

/** Is this exercise one they never want? */
export function neverRule(data: SwapData, never: readonly string[] | undefined): (id: string) => boolean {
  const keys = neverKeysOf(data, never);
  return (id) => keys.has(data.sameAs(id));
}

/** The keys a loved choice is found by: its own while a swap ladder holds that very exercise, else the ones its name covers. */
export function loveKeysOf(data: SwapData, id: string): string[] {
  const keys = keysOf(data, id);
  const own = keys.length < 2 || PATTERNS.some((p) => data.patterns[p]?.candidates.some((c) => data.sameAs(workoutIdOf(c)) === keys[0]));
  return own ? keys.slice(0, 1) : keys;
}
