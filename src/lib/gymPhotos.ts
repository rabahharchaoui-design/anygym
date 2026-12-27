// Open bug TF1 (first offline demo; SPEC 0 rule 4): which exercise photos the active gym's own moves
// need, beyond the plan's (lib/planPhotos.ts). Every move Quick, Replace and the gear swap can offer
// at this gym (the swap ladders' moves its gear fits), and every exercise the search lists that the
// gym can do, or whose gear is not known for sure (search still offers it). Pure.
import type { DemoImages } from './exerciseInfo';
import type { GymKit } from './picker';
import { PATTERNS, supports, workoutIdOf, type SwapData } from './swap';

/** The exercise ids, likely first: the best move of every ladder, then every second best, ...; then the rest. */
export function gymExerciseIds(data: SwapData, gym: GymKit): string[] {
  const ladders = PATTERNS.map((p) => data.patterns[p].candidates.filter((c) => supports(c.requires, gym)).map(workoutIdOf));
  const longest = Math.max(0, ...ladders.map((l) => l.length));
  const ids = new Set<string>();
  for (let rank = 0; rank < longest; rank++) for (const l of ladders) if (l[rank]) ids.add(l[rank]!);
  for (const [id, row] of Object.entries(data.planExercises)) if (!row.requires || supports(row.requires, gym)) ids.add(id);
  return [...ids];
}

/** The WebP paths of these exercises' sure demos: everyone's first frame, then everyone's second, ... Each path once. */
export function framesFirst(ids: readonly string[], demoOf: (id: string) => DemoImages | null): string[] {
  const demos = ids.flatMap((id) => demoOf(id) ?? []);
  const longest = Math.max(0, ...demos.map((d) => d.webp.length));
  const out = new Set<string>();
  for (let i = 0; i < longest; i++) for (const d of demos) if (d.webp[i]) out.add(d.webp[i]!);
  return [...out];
}
