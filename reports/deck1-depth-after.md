# DECK1: curate deck depth BEFORE and AFTER

Made by `DECK_DEPTH_AFTER_OUT=<file> npx vitest run src/lib/__tests__/deck1-depth.test.ts` (header and summary added by hand).
Same decks as reports/deck1-depth-before.md (60 min, goal muscle, 1 to 2 years, nothing hidden, no Review decisions on the phone).
Before: today's pool (`swapPool` over SWAP_DATA), distinct moves until the end line. After: the deck's own pool (`lib/deckPool.ts slotOptions`
over DECK_SWAP_DATA with the 88 usable candidates set), distinct FRESH moves before the second pass starts; then the slot never dead ends:
"second pass" means the next left brings back the least recently skipped move with the line "You have seen every option. Here they are again.".
"end line (one option)" means the slot truly has a single option at that gym, so the honest end line stays. The unit test asserts after >= before
for every row and that every slot with two options or more reaches the second pass instead of the end line.

## Pull day at a full gym

| Slot | Pattern | Before | After |
| --- | --- | ---: | ---: |
| Barbell Bent Over Row | horizontal pull | 13 | 21 |
| Lat Machine Wide Grip Pulldown | vertical pull | 13 | 19 |
| Machine Seated Reverse Fly | rear delt | 5 | 6 |
| Barbell Bicep Curl | biceps | 9 | 26 |
| Cable Tricep Pushdown | triceps | 10 | 16 |
| Crunch | core | 6 | 31 |
| Sit-Up | core | 6 | 31 |
| Standing Calf Raises | calves | 7 | 8 |

## The thinnest slot of every deck and gym

| Gym | Deck | Thinnest slot | Pattern | Before | After |
| --- | --- | --- | --- | ---: | ---: |
| Full gym | pull | Machine Seated Reverse Fly | rear delt | 5 | 6 |
| Full gym | push | Dumbbell Lateral Raise | lateral delt | 3 | 5 |
| Full gym | legs | Leg Extension | quads isolation | 2 | 2 |
| Full gym | full | Hip Thrust | glutes | 6 | 6 |
| Full gym | chest | Dumbbell Lateral Raise | lateral delt | 4 | 6 |
| Full gym | back | Machine Seated Reverse Fly | rear delt | 5 | 6 |
| Hotel gym | pull | Standing Dumbbell Calf Raise | calves | 1 | 1 |
| Hotel gym | push | Dumbbell Lateral Raise | lateral delt | 2 | 4 |
| Hotel gym | legs | Standing Dumbbell Calf Raise | calves | 1 | 1 |
| Hotel gym | full | Single Leg Glute Bridge | glutes | 3 | 3 |
| Home (dumbbells and bench) | pull | Standing Dumbbell Calf Raise | calves | 1 | 1 |
| Home (dumbbells and bench) | push | Dumbbell Lateral Raise | lateral delt | 1 | 3 |
| Home (dumbbells and bench) | legs | Standing Dumbbell Calf Raise | calves | 1 | 1 |
| Home (dumbbells and bench) | full | Single Leg Glute Bridge | glutes | 2 | 2 |
| No equipment | push | Pushups | horizontal push | 2 | 2 |
| No equipment | legs | Bodyweight Squat | squat | 3 | 3 |

## Every gym, deck and slot

| Gym | Deck | Slot (first card) | Pattern | Before | After | Then |
| --- | --- | --- | --- | ---: | ---: | --- |
| Full gym | pull | Barbell Bent Over Row | horizontal pull | 13 | 21 | second pass |
| Full gym | pull | Lat Machine Wide Grip Pulldown | vertical pull | 13 | 19 | second pass |
| Full gym | pull | Machine Seated Reverse Fly | rear delt | 5 | 6 | second pass |
| Full gym | pull | Barbell Bicep Curl | biceps | 9 | 26 | second pass |
| Full gym | pull | Cable Tricep Pushdown | triceps | 10 | 16 | second pass |
| Full gym | pull | Crunch | core | 6 | 31 | second pass |
| Full gym | pull | Sit-Up | core | 6 | 31 | second pass |
| Full gym | pull | Standing Calf Raises | calves | 7 | 8 | second pass |
| Full gym | push | Barbell Bench Press - Medium Grip | horizontal push | 14 | 37 | second pass |
| Full gym | push | Overhead Press | vertical push | 13 | 31 | second pass |
| Full gym | push | Dumbbell Lateral Raise | lateral delt | 3 | 5 | second pass |
| Full gym | push | Cable Tricep Pushdown | triceps | 10 | 16 | second pass |
| Full gym | push | Barbell Bicep Curl | biceps | 9 | 26 | second pass |
| Full gym | push | Seated Side Lateral Raise | lateral delt | 3 | 5 | second pass |
| Full gym | push | Crunch | core | 7 | 32 | second pass |
| Full gym | legs | Barbell Back Squat | squat | 16 | 24 | second pass |
| Full gym | legs | Barbell Straight Leg Romanian Deadlift | hinge | 14 | 18 | second pass |
| Full gym | legs | Leg Extension | quads isolation | 2 | 2 | second pass |
| Full gym | legs | Machine Lying Leg Curl | hamstrings isolation | 4 | 4 | second pass |
| Full gym | legs | Standing Calf Raises | calves | 7 | 8 | second pass |
| Full gym | legs | Crunch | core | 6 | 31 | second pass |
| Full gym | legs | Seated Leg Curl | hamstrings isolation | 4 | 4 | second pass |
| Full gym | legs | Sit-Up | core | 6 | 31 | second pass |
| Full gym | full | Barbell Back Squat | squat | 16 | 25 | second pass |
| Full gym | full | Hip Thrust | glutes | 6 | 6 | second pass |
| Full gym | full | Overhead Press | vertical push | 12 | 30 | second pass |
| Full gym | full | Cable Seated Close Grip Row | horizontal pull | 13 | 21 | second pass |
| Full gym | full | Hyperextension Roman Chair Back Extension | hinge | 13 | 15 | second pass |
| Full gym | full | Machine Bench Press | horizontal push | 14 | 37 | second pass |
| Full gym | full | Lat Machine Wide Grip Pulldown | vertical pull | 12 | 18 | second pass |
| Full gym | full | Dumbbell Lateral Raise | lateral delt | 4 | 6 | second pass |
| Full gym | full | Crunch | core | 7 | 32 | second pass |
| Full gym | chest | Barbell Bench Press - Medium Grip | horizontal push | 14 | 37 | second pass |
| Full gym | chest | Barbell Incline Bench Press | horizontal push | 14 | 37 | second pass |
| Full gym | chest | Cable Tricep Pushdown | triceps | 10 | 16 | second pass |
| Full gym | chest | Barbell Bicep Curl | biceps | 9 | 26 | second pass |
| Full gym | chest | Dumbbell Lateral Raise | lateral delt | 4 | 6 | second pass |
| Full gym | chest | Crunch | core | 7 | 32 | second pass |
| Full gym | chest | Machine Seated Reverse Fly | rear delt | 5 | 6 | second pass |
| Full gym | chest | Standing Calf Raises | calves | 7 | 8 | second pass |
| Full gym | back | Barbell Bent Over Row | horizontal pull | 13 | 21 | second pass |
| Full gym | back | Lat Machine Wide Grip Pulldown | vertical pull | 13 | 19 | second pass |
| Full gym | back | Machine Seated Reverse Fly | rear delt | 5 | 6 | second pass |
| Full gym | back | Barbell Bicep Curl | biceps | 9 | 26 | second pass |
| Full gym | back | Cable Tricep Pushdown | triceps | 10 | 16 | second pass |
| Full gym | back | Dumbbell Lateral Raise | lateral delt | 4 | 6 | second pass |
| Full gym | back | Crunch | core | 6 | 31 | second pass |
| Full gym | back | Sit-Up | core | 6 | 31 | second pass |
| Full gym | back | Standing Calf Raises | calves | 7 | 8 | second pass |
| Full gym | abs | (not available here) |  | 0 |  |  |
| Hotel gym | pull | Cable Seated Close Grip Row | horizontal pull | 3 | 6 | second pass |
| Hotel gym | pull | Reverse Flyes | rear delt | 3 | 3 | second pass |
| Hotel gym | pull | Hammer Curls | biceps | 7 | 21 | second pass |
| Hotel gym | pull | Cable Tricep Pushdown | triceps | 7 | 12 | second pass |
| Hotel gym | pull | Crunch | core | 5 | 26 | second pass |
| Hotel gym | pull | Sit-Up | core | 5 | 26 | second pass |
| Hotel gym | pull | Standing Dumbbell Calf Raise | calves | 1 | 1 | end line (one option) |
| Hotel gym | push | Pushups | horizontal push | 6 | 22 | second pass |
| Hotel gym | push | Dumbbell Shoulder Press | vertical push | 6 | 19 | second pass |
| Hotel gym | push | Dumbbell Lateral Raise | lateral delt | 2 | 4 | second pass |
| Hotel gym | push | Cable Tricep Pushdown | triceps | 7 | 12 | second pass |
| Hotel gym | push | Hammer Curls | biceps | 7 | 21 | second pass |
| Hotel gym | push | Seated Side Lateral Raise | lateral delt | 2 | 4 | second pass |
| Hotel gym | push | Crunch | core | 6 | 27 | second pass |
| Hotel gym | legs | Dumbbell Squat | squat | 8 | 8 | second pass |
| Hotel gym | legs | Stiff-Legged Dumbbell Deadlift | hinge | 5 | 6 | second pass |
| Hotel gym | legs | Standing Dumbbell Calf Raise | calves | 1 | 1 | end line (one option) |
| Hotel gym | legs | Crunch | core | 6 | 27 | second pass |
| Hotel gym | full | Dumbbell Squat | squat | 8 | 8 | second pass |
| Hotel gym | full | Single Leg Glute Bridge | glutes | 3 | 3 | second pass |
| Hotel gym | full | Pushups | horizontal push | 6 | 22 | second pass |
| Hotel gym | full | Cable Seated Close Grip Row | horizontal pull | 3 | 6 | second pass |
| Hotel gym | full | One-Legged Cable Kickback | glutes | 3 | 3 | second pass |
| Hotel gym | full | Dumbbell Shoulder Press | vertical push | 6 | 19 | second pass |
| Hotel gym | full | Hammer Curls | biceps | 7 | 21 | second pass |
| Hotel gym | full | Dumbbell Lateral Raise | lateral delt | 3 | 5 | second pass |
| Hotel gym | full | Crunch | core | 6 | 27 | second pass |
| Hotel gym | chest | (not available here) |  | 0 |  |  |
| Hotel gym | back | (not available here) |  | 0 |  |  |
| Hotel gym | abs | (not available here) |  | 0 |  |  |
| Home (dumbbells and bench) | pull | Single Arm Dumbbell Row | horizontal pull | 2 | 3 | second pass |
| Home (dumbbells and bench) | pull | Reverse Flyes | rear delt | 2 | 2 | second pass |
| Home (dumbbells and bench) | pull | Hammer Curls | biceps | 5 | 16 | second pass |
| Home (dumbbells and bench) | pull | Lying Dumbbell Tricep Extension | triceps | 4 | 5 | second pass |
| Home (dumbbells and bench) | pull | Crunch | core | 4 | 22 | second pass |
| Home (dumbbells and bench) | pull | Sit-Up | core | 4 | 22 | second pass |
| Home (dumbbells and bench) | pull | Standing Dumbbell Calf Raise | calves | 1 | 1 | end line (one option) |
| Home (dumbbells and bench) | push | Pushups | horizontal push | 6 | 20 | second pass |
| Home (dumbbells and bench) | push | Dumbbell Shoulder Press | vertical push | 6 | 17 | second pass |
| Home (dumbbells and bench) | push | Dumbbell Lateral Raise | lateral delt | 1 | 3 | second pass |
| Home (dumbbells and bench) | push | Lying Dumbbell Tricep Extension | triceps | 4 | 5 | second pass |
| Home (dumbbells and bench) | push | Hammer Curls | biceps | 5 | 16 | second pass |
| Home (dumbbells and bench) | push | Seated Side Lateral Raise | lateral delt | 1 | 3 | second pass |
| Home (dumbbells and bench) | push | Crunch | core | 5 | 23 | second pass |
| Home (dumbbells and bench) | legs | Dumbbell Squat | squat | 8 | 8 | second pass |
| Home (dumbbells and bench) | legs | Stiff-Legged Dumbbell Deadlift | hinge | 4 | 5 | second pass |
| Home (dumbbells and bench) | legs | Standing Dumbbell Calf Raise | calves | 1 | 1 | end line (one option) |
| Home (dumbbells and bench) | legs | Crunch | core | 5 | 23 | second pass |
| Home (dumbbells and bench) | full | Dumbbell Squat | squat | 8 | 8 | second pass |
| Home (dumbbells and bench) | full | Single Leg Glute Bridge | glutes | 2 | 2 | second pass |
| Home (dumbbells and bench) | full | Pushups | horizontal push | 6 | 20 | second pass |
| Home (dumbbells and bench) | full | Single Arm Dumbbell Row | horizontal pull | 2 | 3 | second pass |
| Home (dumbbells and bench) | full | Butt Lift (Bridge) | glutes | 2 | 2 | second pass |
| Home (dumbbells and bench) | full | Dumbbell Shoulder Press | vertical push | 6 | 17 | second pass |
| Home (dumbbells and bench) | full | Hammer Curls | biceps | 5 | 16 | second pass |
| Home (dumbbells and bench) | full | Dumbbell Lateral Raise | lateral delt | 2 | 4 | second pass |
| Home (dumbbells and bench) | full | Crunch | core | 5 | 23 | second pass |
| Home (dumbbells and bench) | chest | (not available here) |  | 0 |  |  |
| Home (dumbbells and bench) | back | (not available here) |  | 0 |  |  |
| Home (dumbbells and bench) | abs | (not available here) |  | 0 |  |  |
| No equipment | pull | (not available here) |  | 0 |  |  |
| No equipment | push | Pushups | horizontal push | 2 | 2 | second pass |
| No equipment | push | Handstand Push-Ups | vertical push | 2 | 2 | second pass |
| No equipment | legs | Bodyweight Squat | squat | 3 | 3 | second pass |
| No equipment | legs | Single Leg Glute Bridge | glutes | 3 | 3 | second pass |
| No equipment | full | (not available here) |  | 0 |  |  |
| No equipment | chest | (not available here) |  | 0 |  |  |
| No equipment | back | (not available here) |  | 0 |  |  |
| No equipment | abs | (not available here) |  | 0 |  |  |

## Demo coverage per ladder (cards whose own demo shows)

Made by `DECK_DEMOS_OUT=<file> npx vitest run src/lib/__tests__/deckDemos-deck1.test.ts`. Before: the ladder as today. After: the ladder with the usable candidates joined (each shows its own pair from public/exc/<id>/). The 39 hidden demos (src/data/demoHidden.json) stay hidden: those cards keep cues and "No demo for this one yet". No picture was fetched from the web (PLAN D1 waits on Grok and Rabah).

| Ladder | Cards with a demo before | After (usable candidates join) |
| --- | ---: | ---: |
| horizontal pull | 7 of 7 | 12 of 12 |
| vertical pull | 8 of 8 | 10 of 10 |
| rear delt | 4 of 5 | 5 of 6 |
| biceps | 8 of 9 | 25 of 26 |
| lunge | 1 of 9 | 2 of 10 |
| core | 2 of 8 | 27 of 33 |
| hinge | 4 of 9 | 6 of 11 |
| chest isolation | 0 of 3 | 1 of 4 |
| squat | 8 of 8 | 14 of 14 |
| horizontal push | 6 of 8 | 14 of 16 |
| vertical push | 7 of 7 | 18 of 18 |
| lateral delt | 4 of 4 | 6 of 6 |
| triceps | 10 of 10 | 16 of 16 |
| quads isolation | 1 of 2 | 1 of 2 |
| hamstrings isolation | 2 of 3 | 2 of 3 |
| glutes | 5 of 6 | 5 of 6 |
| calves | 5 of 7 | 6 of 8 |
