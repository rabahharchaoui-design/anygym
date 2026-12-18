// What an exercise's form help may show (SPEC 4.3, 4.4), decided once for the exercise info page
// (board 03) and the in-workout How to section (PLAN HT1). Pure: an ExerciseInfo in, the sure parts out.
import type { DemoImages, ExerciseInfo } from './exerciseInfo';
import { frameCount } from './demoSequence';
import { muscleText } from './muscles';

export interface SureParts {
  /** The catalog match is exact or variant. */
  sure: boolean;
  /** Up to 3 catalog cues; never the plan's own note dressed up as a form cue. */
  tips: string[];
  /** A variant's difference from the photos, shown before the cues. */
  note: string | null;
  /** Nothing at all the app is sure of: the honest empty state. */
  nothing: boolean;
}

/**
 * The catalog's own cues: a sure match, or a catalog exercise whose demo is hidden (its muscles and
 * cues are still the catalog's). A plan row with no sure match has only the plan's own note, which
 * the exercise screen already shows under the name: never repeated as a form cue.
 */
export function sureParts(info: ExerciseInfo): SureParts {
  const sure = info.match === 'exact' || info.match === 'variant';
  const tips = sure || info.muscles ? info.cues.slice(0, 3) : [];
  const note = sure ? info.variantNote : null;
  return { sure, tips, note, nothing: !info.demo && !info.muscles && tips.length === 0 && !note };
}

/** PLAN HT1: the three kinds of How to: the looping demo with cues, words only, or nothing sure. */
export type HowToBucket = 'animation' | 'words' | 'nothing';

export function howToBucket(info: ExerciseInfo): HowToBucket {
  if (info.demo) return 'animation';
  const parts = sureParts(info);
  return parts.nothing ? 'nothing' : 'words';
}

/** The small muscle tag line, the info page's own words ("Glutes · Hamstrings"), or null when none are sure. */
export function muscleTag(info: ExerciseInfo): string | null {
  if (!info.muscles || info.muscles.primary.length === 0) return null;
  return info.muscles.text || muscleText(info.muscles.primary, info.muscles.secondary);
}

/**
 * The start and end frames only (PLAN HT1: one loop alternating the two, never a 3 or 4 frame
 * sequence's middle steps). The same pair the info page labels Start and End.
 */
export function startEnd(demo: DemoImages): DemoImages {
  const last = frameCount(demo) - 1;
  if (last === 1 && demo.webp.length === 2 && demo.jpg.length === 2) return demo;
  return { webp: [demo.webp[0], demo.webp[last]!], jpg: [demo.jpg[0], demo.jpg[last]!] };
}
