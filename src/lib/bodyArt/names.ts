// PLAN 7.3: the region names on their own, so code that only needs the words (the coach, Today's
// "Worked lately" line) does not pull the drawings (about 50 KB) into the first download.
import type { Region } from './index';

/** Plain-word region names for the tap line. */
export const REGION_NAMES: Record<Region, string> = {
  chest: 'Chest',
  obliques: 'Obliques',
  abs: 'Abs',
  biceps: 'Biceps',
  triceps: 'Triceps',
  neck: 'Neck',
  // PLAN 4.4b (11): the shape stands for the side delts too (lib/muscles SHOULDER_PARTS): never "Front delts" alone.
  'front-deltoids': 'Front and side delts',
  head: 'Head',
  adductor: 'Inner thighs',
  quadriceps: 'Quads',
  knees: 'Knees',
  calves: 'Calves',
  forearm: 'Forearms',
  trapezius: 'Traps',
  'back-deltoids': 'Rear delts',
  'upper-back': 'Upper back',
  'lower-back': 'Lower back',
  gluteal: 'Glutes',
  hamstring: 'Hamstrings',
  'left-soleus': 'Calves',
  'right-soleus': 'Calves',
};
