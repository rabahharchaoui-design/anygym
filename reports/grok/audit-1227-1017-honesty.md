STATUS: HANDLED by Claude Dec 29: late, my miss. One MINOR (overhead tricep extension lights the chest), on the open list.
Grok Build honesty audit, written Dec 27 10:27 at 9435352b. A second opinion, not orders: SPEC.md wins.

I'll audit honesty only: numbers, muscles, demos, pace, distance, PRs, XP, and coach lines the app shows without backing. First I'll read the spec and the newest reports so I don't repeat known findings.

The chest-on-extension case is the open item. I'll pin the exact catalog lines and check it against the newest honesty reports before writing the audit.

# Grok honesty audit

- MINOR `data/catalog.json:4075` (the same chest secondary at `data/catalog.json:2387`; shoulders are already left out at `data/muscle-overrides.json:201` and `data/muscle-overrides.json:125`): Dumbbell Single Arm Overhead Tricep Extension is an exact plan match (`data/exercise-map.json:236`). How to (`src/screens/workout/HowTo.tsx:63`) and the info sheet (`src/components/exercise/ExerciseInfo.tsx:73` and `:115`) say "Triceps · Chest" and light the chest. The steps keep the upper arm still and say only the forearm moves (`data/catalog.json:4081`), Watch out repeats that (`data/exercise-cues.json:1034`), and Good for says the triceps (`data/exercise-cues.json:1035`). Lying Dumbbell Tricep Extension, on the triceps ladder (`data/patterns.json:135`), does the same: the line is "Triceps · Chest" while the steps keep the upper arms still and say to use the triceps (`data/catalog.json:2392`), and Good for says the triceps (`data/exercise-cues.json:611`). Smallest fix: drop chest from both secondary lists, the same way those overrides already drop the shoulders, so each line stays "Triceps."
