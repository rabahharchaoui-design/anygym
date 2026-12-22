# How to coverage (PLAN HT1 / HOW1)

Written by `npm run howto-coverage` (src/data/__tests__/howToCoverage.test.ts checks it is current). Every exercise id a workout can open: every plan exercise in data/exercise-map.json and every catalog exercise in data/catalog.json, and (PLAN DECK1) every candidate move the swap and curate decks offer.

- Exercises: 312
- With a How to section that is not empty (demo, cues or muscles): 272 (87%)
- Honest line on purpose (no sure demo, cues or muscles; the map says why): 40
- Demo coverage: 224 of 312 (72%)
- Cue coverage: 270 of 312 (87%)
- Buckets: demo and cues 223, demo without cues 1, words only (cues or muscles, no demo) 48, nothing sure 40

## Missing

### Demo shown, no cues yet (cues to write from the source instructions)

- Side_Jackknife (Side Jackknife)

### No demo (G hid it, or no sure match)

- 28-method-squat (28 Method Squat): no sure match, no cues
- 30-second-interval-sprint (30 Second Interval Sprint): no sure match, no cues
- band-internal-shoulder-rotation-0-degrees (Band Internal Shoulder Rotation (0 degrees)): hidden by review, 3 cues
- band-internal-shoulder-rotation-90-degrees (Band Internal Shoulder Rotation (90 degrees)): no sure match, no cues
- bicep-curl (Bicep Curl): no sure match, no cues
- bird-dog (Bird Dog): no sure match, no cues
- bulgarian-split-squat (Bulgarian Split Squat): no sure match, no cues
- cable-reverse-grip-tricep-pulldown (Cable Reverse Grip Tricep Pulldown): no sure match, no cues
- cable-rope-tricep-extension (Cable Rope Tricep Extension): no sure match, no cues
- chest-fly (Chest Fly): no sure match, no cues
- cross-body-mountain-climber (Cross Body Mountain Climber): no sure match, no cues
- curl-up-crunch (Curl Up Crunch): no sure match, no cues
- dead-bug (Dead Bug): hidden by review, 3 cues
- deadlift (Deadlift): hidden by review, 3 cues
- decline-bench-sit-up (Decline Bench Sit Up): no sure match, no cues
- dumbbell-bench-press (Dumbbell Bench Press): hidden by review, 3 cues
- dumbbell-stationary-lunge (Dumbbell Stationary Lunge): no sure match, no cues
- dumbbell-walking-lunge (Dumbbell Walking Lunge): no sure match, no cues
- dynamic-hip-flexor-stretch (Dynamic Hip Flexor Stretch): no sure match, no cues
- elbow-plank (Elbow Plank): hidden by review, 3 cues
- forearm-finger-roll (Forearm Finger Roll): no sure match, no cues
- front-and-lateral-plate-raise (Front and Lateral Plate Raise): no sure match, no cues
- hip-adductor (Hip Adductor): hidden by review, 3 cues
- incline-plate-press (Incline Plate Press): no sure match, no cues
- knee-hug (Knee Hug): no sure match, no cues
- leg-curl (Leg Curl): no sure match, no cues
- lying-straight-leg-raise (Lying Straight Leg Raise): no sure match, no cues
- machine-seated-chest-fly (Machine Seated Chest Fly): hidden by review, 3 cues
- narrow-grip-lat-pulldown (Narrow Grip Lat Pulldown): no sure match, no cues
- oblique-crunch (Oblique Crunch): no sure match, no cues
- plank (Plank): no sure match, no cues
- plate-russian-twist (Plate Russian Twist): no sure match, no cues
- rear-delt-fly (Rear Delt Fly): no sure match, no cues
- reverse-bicep-curl (Reverse Bicep Curl): no sure match, no cues
- romanian-deadlift (Romanian Deadlift): hidden by review, 3 cues
- russian-twist (Russian Twist): no sure match, no cues
- single-leg-romanian-deadlift (Single Leg Romanian Deadlift): no sure match, no cues
- spider-plank (Spider Plank): no sure match, no cues
- static-pigeon-stretch (Static Pigeon Stretch): no sure match, no cues
- static-proximal-hamstring-stretch (Static Proximal Hamstring Stretch): no sure match, no cues
- static-quadricep-stretch (Static Quadricep Stretch): no sure match, no cues
- sumo-squat (Sumo Squat): no sure match, no cues
- toe-touch (Toe Touch): no sure match, no cues
- upright-row (Upright Row): no sure match, no cues
- wide-lunge (Wide Lunge): no sure match, no cues
- wrist-twist (Wrist Twist): no sure match, no cues
- finisher-stair-climbing (Stair climbing): no sure match, no cues
- finisher-jump-rope (Jump rope): hidden by review, 3 cues
- finisher-cycling (Cycling): no sure match, no cues
- Barbell_Deadlift (Barbell Deadlift): hidden by review, 3 cues
- Barbell_Lunge (Barbell Lunge): hidden by review, 3 cues
- Barbell_Walking_Lunge (Barbell Walking Lunge): hidden by review, 3 cues
- Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench (Bent Over Dumbbell Rear Delt Raise With Head On Bench): hidden by review, 3 cues
- Bodyweight_Walking_Lunge (Bodyweight Walking Lunge): hidden by review, 3 cues
- Butterfly (Butterfly): hidden by review, 3 cues
- Cable_Chest_Press (Cable Chest Press): hidden by review, 3 cues
- Cable_Crunch (Cable Crunch): hidden by review, 3 cues
- Calf_Raises_-_With_Bands (Calf Raises - With Bands): hidden by review, 3 cues
- Dead_Bug (Dead Bug): hidden by review, 3 cues
- Dumbbell_Bench_Press (Dumbbell Bench Press): hidden by review, 3 cues
- Dumbbell_Bicep_Curl (Dumbbell Bicep Curl): hidden by review, 3 cues
- Dumbbell_Flyes (Dumbbell Flyes): hidden by review, 3 cues
- Dumbbell_Lunges (Dumbbell Lunges): hidden by review, 3 cues
- Dumbbell_Rear_Lunge (Dumbbell Rear Lunge): hidden by review, 3 cues
- Dumbbell_Step_Ups (Dumbbell Step Ups): hidden by review, 3 cues
- Glute_Kickback (Glute Kickback): hidden by review, 3 cues
- Hanging_Leg_Raise (Hanging Leg Raise): hidden by review, 3 cues
- Incline_Dumbbell_Flyes (Incline Dumbbell Flyes): hidden by review, 3 cues
- Internal_Rotation_with_Band (Internal Rotation with Band): hidden by review, 3 cues
- Leverage_Chest_Press (Leverage Chest Press): hidden by review, 3 cues
- Machine_Bicep_Curl (Machine Bicep Curl): hidden by review, 3 cues
- Machine_Triceps_Extension (Machine Triceps Extension): hidden by review, 3 cues
- Natural_Glute_Ham_Raise (Natural Glute Ham Raise): hidden by review, 3 cues
- Plank (Plank): hidden by review, 3 cues
- Pull_Through (Pull Through): hidden by review, 3 cues
- Reverse_Crunch (Reverse Crunch): hidden by review, 3 cues
- Romanian_Deadlift (Romanian Deadlift): hidden by review, 3 cues
- Rope_Jumping (Rope Jumping): hidden by review, 3 cues
- Russian_Twist (Russian Twist): hidden by review, 3 cues
- Side_Bridge (Side Bridge): hidden by review, no cues
- Single-Leg_Leg_Extension (Single-Leg Leg Extension): hidden by review, 3 cues
- Smith_Machine_Stiff-Legged_Deadlift (Smith Machine Stiff-Legged Deadlift): hidden by review, 3 cues
- Smith_Single-Leg_Split_Squat (Smith Single-Leg Split Squat): hidden by review, 3 cues
- Split_Squats (Split Squats): hidden by review, 3 cues
- Standing_Barbell_Calf_Raise (Standing Barbell Calf Raise): hidden by review, 3 cues
- Standing_Leg_Curl (Standing Leg Curl): hidden by review, 3 cues
- Sumo_Deadlift (Sumo Deadlift): hidden by review, 3 cues
- Thigh_Adductor (Thigh Adductor): hidden by review, 3 cues

### Accepted same movement matches for match none plan rows (data/howto-matches.json)

- elbow-plank (Elbow Plank) uses Plank: The source's Plank is the forearm plank: weight on the toes and forearms, elbows under the shoulders, body straight, held. No implement on either side. Its demo stays hidden (G's review).

### Honest line only, with same-name moves for G to check (not shipped)

- 28-method-squat (28 Method Squat): A special 28 rep protocol, not a plain squat
- 30-second-interval-sprint (30 Second Interval Sprint): Sprint intervals; no matching movement photo
- band-internal-shoulder-rotation-90-degrees (Band Internal Shoulder Rotation (90 degrees)): Source only shows the elbow at the side, not the 90 degree position
- bicep-curl (Bicep Curl): Name does not say which implement. To check: Machine Bicep Curl, Dumbbell Bicep Curl, Dumbbell Alternate Bicep Curl
- bird-dog (Bird Dog): No bird dog in the source
- bulgarian-split-squat (Bulgarian Split Squat): Source has no rear foot elevated split squat
- cable-reverse-grip-tricep-pulldown (Cable Reverse Grip Tricep Pulldown): Plan does it one arm with a single handle; the source photos show a two hand bar (different implement), so no demo
- cable-rope-tricep-extension (Cable Rope Tricep Extension): Unclear if this is a pushdown or an overhead extension
- chest-fly (Chest Fly): Name does not say which implement
- cross-body-mountain-climber (Cross Body Mountain Climber): Source mountain climber is not the cross body version
- curl-up-crunch (Curl Up Crunch): Not sure this is the same as a plain crunch
- decline-bench-sit-up (Decline Bench Sit Up): Source only has a decline crunch, not a sit up
- dumbbell-stationary-lunge (Dumbbell Stationary Lunge): Source has no stationary lunge
- dumbbell-walking-lunge (Dumbbell Walking Lunge): Source has only a barbell walking lunge
- dynamic-hip-flexor-stretch (Dynamic Hip Flexor Stretch): No dynamic hip flexor stretch in the source
- forearm-finger-roll (Forearm Finger Roll): Implement is not known
- front-and-lateral-plate-raise (Front and Lateral Plate Raise): Source has no combined front and lateral plate raise
- incline-plate-press (Incline Plate Press): Unsure it is the same plate loaded machine
- knee-hug (Knee Hug): Unsure it matches the stretch in the source
- leg-curl (Leg Curl): Name does not say lying or seated. To check: Seated Leg Curl, Standing Leg Curl
- lying-straight-leg-raise (Lying Straight Leg Raise): Source raise is done on a bench, not the floor
- narrow-grip-lat-pulldown (Narrow Grip Lat Pulldown): 2.5 audit: grip width cannot be confirmed from the rear view photos; doubt means none
- oblique-crunch (Oblique Crunch): Source has two different oblique crunches. To check: Kneeling Cable Crunch With Alternating Oblique Twists
- plank (Plank): 2.5 audit: first photo is a kneeling setup, not a plank; doubt means none. To check: Plank, Push Up to Side Plank
- plate-russian-twist (Plate Russian Twist): Source plate twist is lying, not seated
- rear-delt-fly (Rear Delt Fly): Name does not say which implement. To check: Cable Rear Delt Fly
- reverse-bicep-curl (Reverse Bicep Curl): Name does not say which implement
- russian-twist (Russian Twist): Source photos use a weight plate with feet hooked under a bench, not the plan setup (cloud tester audit), so no demo. To check: Russian Twist
- single-leg-romanian-deadlift (Single Leg Romanian Deadlift): Implement is not known
- spider-plank (Spider Plank): No spider plank in the source
- static-pigeon-stretch (Static Pigeon Stretch): No pigeon stretch in the source
- static-proximal-hamstring-stretch (Static Proximal Hamstring Stretch): No matching hamstring stretch in the source
- static-quadricep-stretch (Static Quadricep Stretch): Source quad stretch is done lying with a strap
- sumo-squat (Sumo Squat): Name does not say which implement
- toe-touch (Toe Touch): Unsure which toe touch the plan means
- upright-row (Upright Row): Name does not say which implement. To check: Upright Cable Row, Upright Barbell Row, Upright Row - With Bands
- wide-lunge (Wide Lunge): No clear match in the source
- wrist-twist (Wrist Twist): Implement is not known
- finisher-stair-climbing (Stair climbing): Could be real stairs or a machine
- finisher-cycling (Cycling): Could be road or a stationary bike

## Every exercise

| id | bucket | demo | cues | source and license |
| --- | --- | --- | --- | --- |
| 28-method-squat | nothing | no sure match | 0 | none (no sure match) |
| 30-second-interval-sprint | nothing | no sure match | 0 | none (no sure match) |
| angled-machine-leg-press | animation | shown | 3 | Leg_Press (yuhonas/free-exercise-db, Unlicense (public domain)) |
| band-internal-shoulder-rotation-0-degrees | words | hidden by review | 3 | Internal_Rotation_with_Band (yuhonas/free-exercise-db, Unlicense (public domain)) |
| band-internal-shoulder-rotation-90-degrees | nothing | no sure match | 0 | none (no sure match) |
| barbell-back-squat | animation | shown | 3 | Barbell_Squat (yuhonas/free-exercise-db, Unlicense (public domain)) |
| barbell-bent-over-row | animation | shown | 3 | Bent_Over_Barbell_Row (yuhonas/free-exercise-db, Unlicense (public domain)) |
| barbell-bicep-curl | animation | shown | 3 | Barbell_Curl (yuhonas/free-exercise-db, Unlicense (public domain)) |
| barbell-incline-bench-press | animation | shown | 3 | Barbell_Incline_Bench_Press_-_Medium_Grip (yuhonas/free-exercise-db, Unlicense (public domain)) |
| barbell-straight-leg-romanian-deadlift | animation | shown | 3 | Stiff-Legged_Barbell_Deadlift (yuhonas/free-exercise-db, Unlicense (public domain)) |
| bent-over-barbell-row | animation | shown | 3 | Bent_Over_Barbell_Row (yuhonas/free-exercise-db, Unlicense (public domain)) |
| bicep-curl | nothing | no sure match | 0 | none (no sure match) |
| bird-dog | nothing | no sure match | 0 | none (no sure match) |
| bulgarian-split-squat | nothing | no sure match | 0 | none (no sure match) |
| cable-overhead-tricep-extension | animation | shown | 3 | Cable_Rope_Overhead_Triceps_Extension (yuhonas/free-exercise-db, Unlicense (public domain)) |
| cable-reverse-grip-tricep-pulldown | nothing | no sure match | 0 | none (no sure match) |
| cable-rope-tricep-extension | nothing | no sure match | 0 | none (no sure match) |
| cable-seated-close-grip-row | animation | shown | 3 | Seated_Cable_Rows (yuhonas/free-exercise-db, Unlicense (public domain)) |
| cable-single-arm-bicep-curl | animation | shown | 3 | Standing_One-Arm_Cable_Curl (yuhonas/free-exercise-db, Unlicense (public domain)) |
| cable-tricep-pushdown | animation | shown | 3 | Triceps_Pushdown (yuhonas/free-exercise-db, Unlicense (public domain)) |
| chest-fly | nothing | no sure match | 0 | none (no sure match) |
| cross-body-mountain-climber | nothing | no sure match | 0 | none (no sure match) |
| crunch | animation | shown | 3 | Crunches (yuhonas/free-exercise-db, Unlicense (public domain)) |
| curl-up-crunch | nothing | no sure match | 0 | none (no sure match) |
| dead-bug | words | hidden by review | 3 | Dead_Bug (yuhonas/free-exercise-db, Unlicense (public domain)) |
| deadlift | words | hidden by review | 3 | Barbell_Deadlift (yuhonas/free-exercise-db, Unlicense (public domain)) |
| decline-bench-sit-up | nothing | no sure match | 0 | none (no sure match) |
| dumbbell-arnold-shoulder-press | animation | shown | 3 | Arnold_Dumbbell_Press (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-bench-press | words | hidden by review | 3 | Dumbbell_Bench_Press (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-front-raise | animation | shown | 3 | Front_Two-Dumbbell_Raise (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-lateral-raise | animation | shown | 3 | Side_Lateral_Raise (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-shrug | animation | shown | 3 | Dumbbell_Shrug (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-single-arm-overhead-tricep-extension | animation | shown | 3 | Standing_One-Arm_Dumbbell_Triceps_Extension (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-single-arm-preacher-curl | animation | shown | 3 | One_Arm_Dumbbell_Preacher_Curl (yuhonas/free-exercise-db, Unlicense (public domain)) |
| dumbbell-stationary-lunge | nothing | no sure match | 0 | none (no sure match) |
| dumbbell-walking-lunge | nothing | no sure match | 0 | none (no sure match) |
| dynamic-hip-flexor-stretch | nothing | no sure match | 0 | none (no sure match) |
| elbow-plank | words | hidden by review | 3 | Plank (yuhonas/free-exercise-db, Unlicense (public domain)) |
| forearm-finger-roll | nothing | no sure match | 0 | none (no sure match) |
| front-and-lateral-plate-raise | nothing | no sure match | 0 | none (no sure match) |
| front-squat | animation | shown | 3 | Front_Barbell_Squat (yuhonas/free-exercise-db, Unlicense (public domain)) |
| hip-abductor | animation | shown | 3 | Thigh_Abductor (yuhonas/free-exercise-db, Unlicense (public domain)) |
| hip-adductor | words | hidden by review | 3 | Thigh_Adductor (yuhonas/free-exercise-db, Unlicense (public domain)) |
| hip-thrust | animation | shown | 3 | Barbell_Hip_Thrust (yuhonas/free-exercise-db, Unlicense (public domain)) |
| hyperextension-roman-chair-back-extension | animation | shown | 3 | Hyperextensions_Back_Extensions (yuhonas/free-exercise-db, Unlicense (public domain)) |
| incline-plate-press | nothing | no sure match | 0 | none (no sure match) |
| kettlebell-goblet-squat | animation | shown | 3 | Goblet_Squat (yuhonas/free-exercise-db, Unlicense (public domain)) |
| knee-hug | nothing | no sure match | 0 | none (no sure match) |
| lat-machine-wide-grip-pulldown | animation | shown | 3 | Wide-Grip_Lat_Pulldown (yuhonas/free-exercise-db, Unlicense (public domain)) |
| leg-curl | nothing | no sure match | 0 | none (no sure match) |
| leg-extension | animation | shown | 3 | Leg_Extensions (yuhonas/free-exercise-db, Unlicense (public domain)) |
| leg-press | animation | shown | 3 | Leg_Press (yuhonas/free-exercise-db, Unlicense (public domain)) |
| leg-press-machine-calf-raise | animation | shown | 3 | Calf_Press_On_The_Leg_Press_Machine (yuhonas/free-exercise-db, Unlicense (public domain)) |
| lying-straight-leg-raise | nothing | no sure match | 0 | none (no sure match) |
| machine-leg-press | animation | shown | 3 | Narrow_Stance_Leg_Press (yuhonas/free-exercise-db, Unlicense (public domain)) |
| machine-lying-leg-curl | animation | shown | 3 | Lying_Leg_Curls (yuhonas/free-exercise-db, Unlicense (public domain)) |
| machine-seated-calf-raise | animation | shown | 3 | Seated_Calf_Raise (yuhonas/free-exercise-db, Unlicense (public domain)) |
| machine-seated-chest-fly | words | hidden by review | 3 | Butterfly (yuhonas/free-exercise-db, Unlicense (public domain)) |
| machine-seated-leg-extension | animation | shown | 3 | Leg_Extensions (yuhonas/free-exercise-db, Unlicense (public domain)) |
| machine-seated-reverse-fly | animation | shown | 3 | Reverse_Machine_Flyes (yuhonas/free-exercise-db, Unlicense (public domain)) |
| narrow-grip-lat-pulldown | nothing | no sure match | 0 | none (no sure match) |
| oblique-crunch | nothing | no sure match | 0 | none (no sure match) |
| overhead-press | animation | shown | 3 | Standing_Military_Press (yuhonas/free-exercise-db, Unlicense (public domain)) |
| plank | nothing | no sure match | 0 | none (no sure match) |
| plate-russian-twist | nothing | no sure match | 0 | none (no sure match) |
| rear-delt-fly | nothing | no sure match | 0 | none (no sure match) |
| reverse-bicep-curl | nothing | no sure match | 0 | none (no sure match) |
| romanian-deadlift | words | hidden by review | 3 | Romanian_Deadlift (yuhonas/free-exercise-db, Unlicense (public domain)) |
| russian-twist | nothing | no sure match | 0 | none (no sure match) |
| single-arm-dumbbell-row | animation | shown | 3 | One-Arm_Dumbbell_Row (yuhonas/free-exercise-db, Unlicense (public domain)) |
| single-leg-romanian-deadlift | nothing | no sure match | 0 | none (no sure match) |
| smith-machine-upright-row | animation | shown | 3 | Smith_Machine_Upright_Row (yuhonas/free-exercise-db, Unlicense (public domain)) |
| spider-plank | nothing | no sure match | 0 | none (no sure match) |
| static-pigeon-stretch | nothing | no sure match | 0 | none (no sure match) |
| static-proximal-hamstring-stretch | nothing | no sure match | 0 | none (no sure match) |
| static-quadricep-stretch | nothing | no sure match | 0 | none (no sure match) |
| sumo-squat | nothing | no sure match | 0 | none (no sure match) |
| toe-touch | nothing | no sure match | 0 | none (no sure match) |
| upright-row | nothing | no sure match | 0 | none (no sure match) |
| v-up | animation | shown | 3 | Jackknife_Sit-Up (yuhonas/free-exercise-db, Unlicense (public domain)) |
| wide-grip-pull-up | animation | shown | 3 | Pullups (yuhonas/free-exercise-db, Unlicense (public domain)) |
| wide-lunge | nothing | no sure match | 0 | none (no sure match) |
| wrist-twist | nothing | no sure match | 0 | none (no sure match) |
| finisher-stair-climbing | nothing | no sure match | 0 | none (no sure match) |
| finisher-jump-rope | words | hidden by review | 3 | Rope_Jumping (yuhonas/free-exercise-db, Unlicense (public domain)) |
| finisher-cycling | nothing | no sure match | 0 | none (no sure match) |
| Ab_Crunch_Machine | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Ab_Roller | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Arnold_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Back_Flyes_-_With_Bands | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Band_Assisted_Pull-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Bench_Press_-_Medium_Grip | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Deadlift | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Glute_Bridge | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Hip_Thrust | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Incline_Bench_Press_-_Medium_Grip | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Lunge | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Barbell_Walking_Lunge | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Bench_Dips | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Bent_Over_Barbell_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Bent_Over_Two-Dumbbell_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Bodyweight_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Bodyweight_Walking_Lunge | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Butt_Lift_Bridge | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Butterfly | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Cable_Chest_Press | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Cable_Crossover | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Cable_Crunch | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Cable_Rear_Delt_Fly | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Cable_Rope_Overhead_Triceps_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Cable_Seated_Lateral_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Calf_Press_On_The_Leg_Press_Machine | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Calf_Raises_-_With_Bands | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Chin-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Close-Grip_Barbell_Bench_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Close-Grip_Front_Lat_Pulldown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Concentration_Curls | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Crunches | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dead_Bug | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dips_-_Triceps_Version | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Bench_Press | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Bicep_Curl | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Flyes | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Lunges | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Rear_Lunge | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Shoulder_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Shrug | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Dumbbell_Step_Ups | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| EZ-Bar_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| EZ-Bar_Skullcrusher | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Face_Pull | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Flat_Bench_Cable_Flyes | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Front_Barbell_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Front_Two-Dumbbell_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Glute_Kickback | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Goblet_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Good_Morning | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Hack_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Hammer_Curls | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Handstand_Push-Ups | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Hanging_Leg_Raise | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Hyperextensions_Back_Extensions | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Incline_Cable_Flye | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Incline_Dumbbell_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Incline_Dumbbell_Flyes | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Incline_Push-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Internal_Rotation_with_Band | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Inverted_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Jackknife_Sit-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Lateral_Raise_-_With_Bands | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Leg_Extensions | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Leg_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Leverage_Chest_Press | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Leverage_Iso_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Lying_Dumbbell_Tricep_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Lying_Leg_Curls | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Lying_T-Bar_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Machine_Bench_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Machine_Bicep_Curl | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Machine_Shoulder_Military_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Machine_Triceps_Extension | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Narrow_Stance_Leg_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Natural_Glute_Ham_Raise | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| One-Arm_Dumbbell_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| One-Legged_Cable_Kickback | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| One_Arm_Dumbbell_Preacher_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Plank | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Preacher_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Pull_Through | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Pullups | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Pushups | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Reverse_Crunch | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Reverse_Flyes | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Reverse_Machine_Flyes | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Romanian_Deadlift | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Rope_Jumping | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Russian_Twist | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Seated_Barbell_Military_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Seated_Cable_Rows | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Seated_Calf_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Seated_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Seated_Leg_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Seated_Side_Lateral_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Side_Bridge | words | hidden by review | 0 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Side_Lateral_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Single-Leg_Leg_Extension | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Single_Leg_Glute_Bridge | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Sit-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Bench_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Bent_Over_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Calf_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Overhead_Shoulder_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Stiff-Legged_Deadlift | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Machine_Upright_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Smith_Single-Leg_Split_Squat | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Split_Squat_with_Dumbbells | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Split_Squats | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Barbell_Calf_Raise | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Biceps_Cable_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Calf_Raises | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Dumbbell_Calf_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Leg_Curl | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Low-Pulley_Deltoid_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_Military_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_One-Arm_Cable_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Standing_One-Arm_Dumbbell_Triceps_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Stiff-Legged_Barbell_Deadlift | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Stiff-Legged_Dumbbell_Deadlift | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Straight-Arm_Pulldown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Sumo_Deadlift | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Thigh_Abductor | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Thigh_Adductor | words | hidden by review | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Trap_Bar_Deadlift | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Tricep_Dumbbell_Kickback | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Triceps_Pushdown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Triceps_Pushdown_-_Rope_Attachment | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Underhand_Cable_Pulldowns | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| V-Bar_Pulldown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| Wide-Grip_Lat_Pulldown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) |
| 3_4_Sit-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Alternate_Hammer_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Alternate_Heel_Touchers | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Alternate_Incline_Dumbbell_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Band_Pull_Apart | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Barbell_Ab_Rollout_-_On_Knees | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Barbell_Full_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Barbell_Hack_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Barbell_Side_Split_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Bent-Knee_Hip_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Bent_Over_Two-Dumbbell_Row_With_Palms_In | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Butt-Ups | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cable_Hammer_Curls_-_Rope_Attachment | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cable_Incline_Triceps_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cable_One_Arm_Tricep_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cable_Reverse_Crunch | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cable_Shoulder_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Close-Grip_Standing_Barbell_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cocoons | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cross-Body_Crunch | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Cross_Body_Hammer_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Crunch_-_Hands_Overhead | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Dumbbell_Alternate_Bicep_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Dumbbell_Bench_Press_with_Neutral_Grip | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Dumbbell_One-Arm_Shoulder_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Dumbbell_Prone_Incline_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Elbow_to_Knee | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Flat_Bench_Lying_Leg_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Flexor_Incline_Dumbbell_Curls | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Frog_Sit-Ups | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Front_Squat_Clean_Grip | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Full_Range-Of-Motion_Lat_Pulldown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Hammer_Grip_Incline_DB_Bench_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Incline_Barbell_Triceps_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Incline_Dumbbell_Bench_With_Palms_Facing_In | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Incline_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Incline_Hammer_Curls | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Janda_Sit-Up | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kettlebell_Arnold_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kettlebell_Figure_8 | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kettlebell_One-Legged_Deadlift | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kettlebell_Pass_Between_The_Legs | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kettlebell_Seated_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kettlebell_Windmill | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Leg_Pull-In | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Lying_Cable_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Narrow_Stance_Squats | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Oblique_Crunches | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Oblique_Crunches_-_On_The_Floor | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One-Arm_Flat_Bench_Dumbbell_Flye | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One-Arm_Incline_Lateral_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One-Arm_Kettlebell_Floor_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One-Arm_Kettlebell_Military_Press_To_The_Side | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One-Arm_Kettlebell_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One_Arm_Dumbbell_Bench_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| One_Arm_Lat_Pulldown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Pallof_Press_With_Rotation | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Rack_Pulls | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Reverse_Barbell_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Reverse_Cable_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Reverse_Grip_Bent-Over_Rows | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Reverse_Grip_Triceps_Pushdown | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Rocking_Standing_Calf_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Seated_Flat_Bench_Leg_Pull-In | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Seated_Leg_Tucks | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Seated_One-arm_Cable_Pulley_Rows | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| See-Saw_Press_Alternating_Side_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Shotgun_Row | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Shoulder_Press_-_With_Bands | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Side_Jackknife | animation | shown | 0 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Side_Laterals_to_Front_Raise | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Squats_-_With_Bands | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Alternating_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Cable_Chest_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Dumbbell_Reverse_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Inner-Biceps_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Palm-In_One-Arm_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Standing_Palms-In_Dumbbell_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Triceps_Pushdown_-_V-Bar_Attachment | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Tuck_Crunch | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Wide-Grip_Barbell_Bench_Press | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Wide-Grip_Standing_Barbell_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Wide_Stance_Barbell_Squat | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
| Zottman_Curl | animation | shown | 3 | yuhonas/free-exercise-db, Unlicense (public domain) (candidate move offered by the decks) |
