# DECK1 step 0: curate deck depth BEFORE (s4-run aa0df1ed, today's code)

Made by `DECK_DEPTH_OUT=reports/deck1-depth-before.md npx vitest run src/lib/__tests__/deck1-depth.test.ts` (then this header added).
For each gym kind and each Quick target deck (60 min, goal muscle, 1 to 2 years), the test swipes left on one slot again and again
exactly as `useDeck` does (`swapPool` with every move the slot already showed left out; the first of the pool goes in) and counts the
distinct moves the slot shows before the end line ("That is every move your gym has for this"), the first card included.
Lefts before the end line = distinct moves minus 1. No moves hidden, no soft dislikes, no approved candidates.

Gyms: Full gym = the full preset; Hotel gym = the hotel preset; Home = dumbbells (5 to 50 lb) and a flat and adjustable bench; No equipment = nothing.

Grok's numbers re-verified (pull day, full gym): Grok said horizontal pull 13, vertical pull 12, rear delt 3, biceps 7 (lefts).
Measured here: Barbell Bent Over Row (horizontal pull) 13 distinct = 12 lefts; Lat Machine Wide Grip Pulldown (vertical pull) 13 = 12 lefts;
Machine Seated Reverse Fly (rear delt) 5 = 4 lefts; Barbell Bicep Curl (biceps) 9 = 8 lefts. Close to Grok's, not identical: the exact
count depends on the other moves already in the deck (they are never offered twice) and which move starts the slot. The shape of his
finding holds: rear delt and biceps are thin, and every slot dead ends.

| Gym | Deck | Slot (first card) | Pattern | Distinct moves |
| --- | --- | --- | --- | ---: |
| Full gym | pull | Barbell Bent Over Row | horizontal pull | 13 |
| Full gym | pull | Lat Machine Wide Grip Pulldown | vertical pull | 13 |
| Full gym | pull | Machine Seated Reverse Fly | rear delt | 5 |
| Full gym | pull | Barbell Bicep Curl | biceps | 9 |
| Full gym | pull | Cable Tricep Pushdown | triceps | 10 |
| Full gym | pull | Crunch | core | 6 |
| Full gym | pull | Sit-Up | core | 6 |
| Full gym | pull | Standing Calf Raises | calves | 7 |
| Full gym | push | Barbell Bench Press - Medium Grip | horizontal push | 14 |
| Full gym | push | Overhead Press | vertical push | 13 |
| Full gym | push | Dumbbell Lateral Raise | lateral delt | 3 |
| Full gym | push | Cable Tricep Pushdown | triceps | 10 |
| Full gym | push | Barbell Bicep Curl | biceps | 9 |
| Full gym | push | Seated Side Lateral Raise | lateral delt | 3 |
| Full gym | push | Crunch | core | 7 |
| Full gym | legs | Barbell Back Squat | squat | 16 |
| Full gym | legs | Barbell Straight Leg Romanian Deadlift | hinge | 14 |
| Full gym | legs | Leg Extension | quads isolation | 2 |
| Full gym | legs | Machine Lying Leg Curl | hamstrings isolation | 4 |
| Full gym | legs | Standing Calf Raises | calves | 7 |
| Full gym | legs | Crunch | core | 6 |
| Full gym | legs | Seated Leg Curl | hamstrings isolation | 4 |
| Full gym | legs | Sit-Up | core | 6 |
| Full gym | full | Barbell Back Squat | squat | 16 |
| Full gym | full | Hip Thrust | glutes | 6 |
| Full gym | full | Overhead Press | vertical push | 12 |
| Full gym | full | Cable Seated Close Grip Row | horizontal pull | 13 |
| Full gym | full | Hyperextension Roman Chair Back Extension | hinge | 13 |
| Full gym | full | Machine Bench Press | horizontal push | 14 |
| Full gym | full | Lat Machine Wide Grip Pulldown | vertical pull | 12 |
| Full gym | full | Dumbbell Lateral Raise | lateral delt | 4 |
| Full gym | full | Crunch | core | 7 |
| Full gym | chest | Barbell Bench Press - Medium Grip | horizontal push | 14 |
| Full gym | chest | Barbell Incline Bench Press | horizontal push | 14 |
| Full gym | chest | Cable Tricep Pushdown | triceps | 10 |
| Full gym | chest | Barbell Bicep Curl | biceps | 9 |
| Full gym | chest | Dumbbell Lateral Raise | lateral delt | 4 |
| Full gym | chest | Crunch | core | 7 |
| Full gym | chest | Machine Seated Reverse Fly | rear delt | 5 |
| Full gym | chest | Standing Calf Raises | calves | 7 |
| Full gym | back | Barbell Bent Over Row | horizontal pull | 13 |
| Full gym | back | Lat Machine Wide Grip Pulldown | vertical pull | 13 |
| Full gym | back | Machine Seated Reverse Fly | rear delt | 5 |
| Full gym | back | Barbell Bicep Curl | biceps | 9 |
| Full gym | back | Cable Tricep Pushdown | triceps | 10 |
| Full gym | back | Dumbbell Lateral Raise | lateral delt | 4 |
| Full gym | back | Crunch | core | 6 |
| Full gym | back | Sit-Up | core | 6 |
| Full gym | back | Standing Calf Raises | calves | 7 |
| Full gym | abs | (not available here) |  | 0 |
| Hotel gym | pull | Cable Seated Close Grip Row | horizontal pull | 3 |
| Hotel gym | pull | Reverse Flyes | rear delt | 3 |
| Hotel gym | pull | Hammer Curls | biceps | 7 |
| Hotel gym | pull | Cable Tricep Pushdown | triceps | 7 |
| Hotel gym | pull | Crunch | core | 5 |
| Hotel gym | pull | Sit-Up | core | 5 |
| Hotel gym | pull | Standing Dumbbell Calf Raise | calves | 1 |
| Hotel gym | push | Pushups | horizontal push | 6 |
| Hotel gym | push | Dumbbell Shoulder Press | vertical push | 6 |
| Hotel gym | push | Dumbbell Lateral Raise | lateral delt | 2 |
| Hotel gym | push | Cable Tricep Pushdown | triceps | 7 |
| Hotel gym | push | Hammer Curls | biceps | 7 |
| Hotel gym | push | Seated Side Lateral Raise | lateral delt | 2 |
| Hotel gym | push | Crunch | core | 6 |
| Hotel gym | legs | Dumbbell Squat | squat | 8 |
| Hotel gym | legs | Stiff-Legged Dumbbell Deadlift | hinge | 5 |
| Hotel gym | legs | Standing Dumbbell Calf Raise | calves | 1 |
| Hotel gym | legs | Crunch | core | 6 |
| Hotel gym | full | Dumbbell Squat | squat | 8 |
| Hotel gym | full | Single Leg Glute Bridge | glutes | 3 |
| Hotel gym | full | Pushups | horizontal push | 6 |
| Hotel gym | full | Cable Seated Close Grip Row | horizontal pull | 3 |
| Hotel gym | full | One-Legged Cable Kickback | glutes | 3 |
| Hotel gym | full | Dumbbell Shoulder Press | vertical push | 6 |
| Hotel gym | full | Hammer Curls | biceps | 7 |
| Hotel gym | full | Dumbbell Lateral Raise | lateral delt | 3 |
| Hotel gym | full | Crunch | core | 6 |
| Hotel gym | chest | (not available here) |  | 0 |
| Hotel gym | back | (not available here) |  | 0 |
| Hotel gym | abs | (not available here) |  | 0 |
| Home (dumbbells and bench) | pull | Single Arm Dumbbell Row | horizontal pull | 2 |
| Home (dumbbells and bench) | pull | Reverse Flyes | rear delt | 2 |
| Home (dumbbells and bench) | pull | Hammer Curls | biceps | 5 |
| Home (dumbbells and bench) | pull | Lying Dumbbell Tricep Extension | triceps | 4 |
| Home (dumbbells and bench) | pull | Crunch | core | 4 |
| Home (dumbbells and bench) | pull | Sit-Up | core | 4 |
| Home (dumbbells and bench) | pull | Standing Dumbbell Calf Raise | calves | 1 |
| Home (dumbbells and bench) | push | Pushups | horizontal push | 6 |
| Home (dumbbells and bench) | push | Dumbbell Shoulder Press | vertical push | 6 |
| Home (dumbbells and bench) | push | Dumbbell Lateral Raise | lateral delt | 1 |
| Home (dumbbells and bench) | push | Lying Dumbbell Tricep Extension | triceps | 4 |
| Home (dumbbells and bench) | push | Hammer Curls | biceps | 5 |
| Home (dumbbells and bench) | push | Seated Side Lateral Raise | lateral delt | 1 |
| Home (dumbbells and bench) | push | Crunch | core | 5 |
| Home (dumbbells and bench) | legs | Dumbbell Squat | squat | 8 |
| Home (dumbbells and bench) | legs | Stiff-Legged Dumbbell Deadlift | hinge | 4 |
| Home (dumbbells and bench) | legs | Standing Dumbbell Calf Raise | calves | 1 |
| Home (dumbbells and bench) | legs | Crunch | core | 5 |
| Home (dumbbells and bench) | full | Dumbbell Squat | squat | 8 |
| Home (dumbbells and bench) | full | Single Leg Glute Bridge | glutes | 2 |
| Home (dumbbells and bench) | full | Pushups | horizontal push | 6 |
| Home (dumbbells and bench) | full | Single Arm Dumbbell Row | horizontal pull | 2 |
| Home (dumbbells and bench) | full | Butt Lift (Bridge) | glutes | 2 |
| Home (dumbbells and bench) | full | Dumbbell Shoulder Press | vertical push | 6 |
| Home (dumbbells and bench) | full | Hammer Curls | biceps | 5 |
| Home (dumbbells and bench) | full | Dumbbell Lateral Raise | lateral delt | 2 |
| Home (dumbbells and bench) | full | Crunch | core | 5 |
| Home (dumbbells and bench) | chest | (not available here) |  | 0 |
| Home (dumbbells and bench) | back | (not available here) |  | 0 |
| Home (dumbbells and bench) | abs | (not available here) |  | 0 |
| No equipment | pull | (not available here) |  | 0 |
| No equipment | push | Pushups | horizontal push | 2 |
| No equipment | push | Handstand Push-Ups | vertical push | 2 |
| No equipment | legs | Bodyweight Squat | squat | 3 |
| No equipment | legs | Single Leg Glute Bridge | glutes | 3 |
| No equipment | full | (not available here) |  | 0 |
| No equipment | chest | (not available here) |  | 0 |
| No equipment | back | (not available here) |  | 0 |
| No equipment | abs | (not available here) |  | 0 |
