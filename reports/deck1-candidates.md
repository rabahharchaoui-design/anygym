# DECK1: which candidate moves the decks offer without a phone approval

Written by `DECK_CANDIDATES_OUT=reports/deck1-candidates.md npx vitest run src/lib/candidates/__tests__/usable-deck1.test.ts` from `src/lib/candidates/usable.ts` (candidateVerdicts).
A candidate is usable only when every automatic check agrees (pattern against the source category, force and mechanic; gear and load exactly as the source and the name give them; muscles never set or corrected by hand, a sure primary region; both of its own photos in public/exc/<id>/, seen with no note and not on the pre check list; not the same movement and implement as a catalog move). A phone's own Review approvals and rejections still win both ways.

Total 288: usable 77, held 211.

## Usable per pattern

| Pattern | Usable |
| --- | ---: |
| biceps | 17 |
| calves | 1 |
| chest isolation | 1 |
| core | 15 |
| hinge | 2 |
| horizontal pull | 5 |
| horizontal push | 8 |
| lateral delt | 1 |
| lunge | 1 |
| rear delt | 1 |
| squat | 6 |
| triceps | 6 |
| vertical pull | 2 |
| vertical push | 11 |

## Top reasons a candidate is held (a candidate can have several)

| Reason | Candidates |
| --- | ---: |
| no deck slot | 116 |
| gear added by hand | 38 |
| unsure at the photo pre check | 20 |
| shoulder part set by hand | 18 |
| gear named by hand | 16 |
| photo note | 14 |
| muscles corrected by hand | 13 |
| pattern disagrees with the source mechanic | 12 |
| load set by hand | 11 |
| load unknown | 9 |
| abs not shown by its own name or steps | 8 |
| no sure primary muscle | 6 |
| pattern disagrees with the source category | 4 |
| abs or obliques not sure | 3 |
| obliques named in its own name or steps but not among its muscles | 3 |
| shoulder part not sure | 2 |
| pattern disagrees with the source force | 2 |
| no source instructions | 2 |

## Every candidate

Muscles: what the app says for it. Abs shown by: the words of its own name or steps that make a source "abdominals" sure (absEvidence).

| Candidate | Pattern | Muscles | Abs shown by | Verdict |
| --- | --- | --- | --- | --- |
| 3_4_Sit-Up | core | Abs | Sit-Up | usable |
| 90_90_Hamstring | mobility | Hamstrings · Calves |  | held: no deck slot: mobility is not a swap ladder |
| All_Fours_Quad_Stretch | mobility | Quads |  | held: no deck slot: mobility is not a swap ladder |
| Alternate_Hammer_Curl | biceps | Biceps · Forearms |  | usable |
| Alternate_Heel_Touchers | core | Abs | Crunch | held: abs or obliques not sure: it crunches to one side or twists and its steps never name the abs, a person sets the muscle |
| Alternate_Incline_Dumbbell_Curl | biceps | Biceps · Forearms |  | usable |
| Alternating_Deltoid_Raise | lateral delt | not sure |  | held: shoulder part not sure: the move raises the arm both ways, a person sets it; no sure primary muscle; unsure at the photo pre check: Filed as a side delt raise but the photos show the arm going forward and overhead (front delts). |
| Alternating_Floor_Press | horizontal push | Chest · Abs, front delts, triceps |  | held: load unknown: the logger cannot count it |
| Alternating_Hang_Clean | power | Hamstrings · Biceps, calves, forearms, glutes, lower back, traps |  | held: no deck slot: power is not a swap ladder; load unknown: the logger cannot count it |
| Alternating_Kettlebell_Press | vertical push | Front delts · Triceps |  | held: load unknown: the logger cannot count it |
| Alternating_Kettlebell_Row | horizontal pull | Mid back · Biceps, lats |  | held: pattern disagrees with the source mechanic: isolation, a horizontal pull move is compound; load unknown: the logger cannot count it |
| Ankle_Circles | mobility | Calves |  | held: no deck slot: mobility is not a swap ladder |
| Ankle_On_The_Knee | mobility | Glutes |  | held: no deck slot: mobility is not a swap ladder |
| Band_Good_Morning | hinge | Hamstrings · Glutes, lower back |  | held: unsure at the photo pre check: The band is hard to see in the photos; kettlebells sit in the frame. |
| Band_Pull_Apart | rear delt | Rear delts · Mid back, traps |  | usable |
| Band_Skull_Crusher | triceps | Triceps |  | held: unsure at the photo pre check: Done lying on a bench, but only a band is listed as gear. |
| Barbell_Ab_Rollout_-_On_Knees | core | Abs · Lower back | Rollout | usable |
| Barbell_Full_Squat | squat | Quads · Calves, glutes, hamstrings, lower back |  | usable |
| Barbell_Hack_Squat | squat | Quads · Calves, forearms, hamstrings |  | usable |
| Barbell_Rear_Delt_Row | rear delt | Rear delts · Biceps, lats, mid back |  | held: pattern disagrees with the source mechanic: compound, a rear delt move is isolation |
| Barbell_Seated_Calf_Raise | calves | Calves |  | held: gear added by hand: flat_bench or adjustable_bench |
| Barbell_Shoulder_Press | vertical push | Front delts · Chest, triceps |  | held: gear added by hand: adjustable_bench |
| Barbell_Shrug | accessory | Traps |  | held: no deck slot: accessory is not a swap ladder |
| Barbell_Shrug_Behind_The_Back | accessory | Traps · Forearms, mid back |  | held: no deck slot: accessory is not a swap ladder |
| Barbell_Side_Bend | core | Abs · Lower back | nothing | held: abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle; unsure at the photo pre check: A side bend works the obliques; listed as abs and lower back. |
| Barbell_Side_Split_Squat | lunge | Quads · Calves, hamstrings, lower back |  | usable |
| Barbell_Squat_To_A_Bench | squat | Quads · Calves, glutes, hamstrings, lower back |  | held: unsure at the photo pre check: The photos show a box, not a bench. |
| Barbell_Step_Ups | lunge | Quads · Calves, glutes, hamstrings |  | held: gear added by hand: flat_bench or adjustable_bench; photo note: steps onto a low platform; a flat bench serves; unsure at the photo pre check: The photos show a box; the gear says bench. |
| Bench_Press_-_With_Bands | horizontal push | Chest · Front delts, triceps |  | held: unsure at the photo pre check: Needs a barbell, rack and bench as well as bands; only bands and a bench are listed. |
| Bent-Arm_Barbell_Pullover | vertical pull | Lats · Chest, triceps |  | held: gear added by hand: flat_bench or adjustable_bench; shoulder part set by hand |
| Bent-Arm_Dumbbell_Pullover | vertical pull | Lats · Chest, triceps |  | held: pattern disagrees with the source force: push, a vertical pull move pulls; gear added by hand: flat_bench or adjustable_bench; load set by hand: single; muscles corrected by hand |
| Bent-Knee_Hip_Raise | core | Abs | bring your knees in towards you as you maintain the 75 degree angle bend in | usable |
| Bent_Over_Low-Pulley_Side_Lateral | rear delt | Rear delts · Lower back, mid back, traps |  | held: shoulder part set by hand |
| Bent_Over_Two-Arm_Long_Bar_Row | horizontal pull | Mid back · Biceps, lats |  | held: photo note: a bar end row with a handle |
| Bent_Over_Two-Dumbbell_Row_With_Palms_In | horizontal pull | Mid back · Biceps, lats |  | usable |
| Bicycling_Stationary | cardio | Quads · Calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Butt-Ups | core | Abs | squeezing your abs | usable |
| Cable_Hammer_Curls_-_Rope_Attachment | biceps | Biceps |  | usable |
| Cable_Incline_Triceps_Extension | triceps | Triceps |  | usable |
| Cable_Internal_Rotation | accessory | Rotator cuff |  | held: no deck slot: accessory is not a swap ladder; no sure primary muscle |
| Cable_Lying_Triceps_Extension | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Cable_One_Arm_Tricep_Extension | triceps | Triceps |  | usable |
| Cable_Reverse_Crunch | core | Abs | Crunch | usable |
| Cable_Rope_Rear-Delt_Rows | rear delt | Rear delts · Biceps, mid back |  | held: pattern disagrees with the source mechanic: compound, a rear delt move is isolation |
| Cable_Shoulder_Press | vertical push | Front delts · Triceps |  | usable |
| Cable_Shrugs | accessory | Traps |  | held: no deck slot: accessory is not a swap ladder |
| Cable_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder |
| Calf_Stretch_Elbows_Against_Wall | mobility | Calves |  | held: no deck slot: mobility is not a swap ladder |
| Calf_Stretch_Hands_Against_Wall | mobility | Calves |  | held: no deck slot: mobility is not a swap ladder |
| Carioca_Quick_Step | cardio | Inner thighs · Abs, outer hips, calves, glutes, hamstrings, quads |  | held: no deck slot: cardio is not a swap ladder; unsure at the photo pre check: Listed with inner thighs as the main muscle for a footwork drill. |
| Cat_Stretch | mobility | Lower back · Mid back, traps |  | held: no deck slot: mobility is not a swap ladder |
| Childs_Pose | mobility | Lower back · Glutes, mid back |  | held: no deck slot: mobility is not a swap ladder |
| Chin_To_Chest_Stretch | mobility | Neck · Traps |  | held: no deck slot: mobility is not a swap ladder |
| Clock_Push-Up | horizontal push | Chest · Front delts, triceps |  | held: shoulder part set by hand |
| Close-Grip_Dumbbell_Press | triceps | Triceps · Chest, front delts |  | held: pattern disagrees with the source mechanic: compound, a triceps move is isolation; gear added by hand: flat_bench or adjustable_bench |
| Close-Grip_EZ_Bar_Curl | biceps | Biceps · Forearms |  | held: photo note: the photos show an EZ bar (the source says barbell) |
| Close-Grip_Standing_Barbell_Curl | biceps | Biceps · Forearms |  | usable |
| Cocoons | core | Abs | crunch | usable |
| Cross-Body_Crunch | core | Abs | Crunch | usable |
| Cross_Body_Hammer_Curl | biceps | Biceps · Forearms |  | usable |
| Cross_Over_-_With_Bands | chest isolation | Chest · Biceps, front delts |  | held: pattern disagrees with the source mechanic: compound, a chest isolation move is isolation; shoulder part set by hand |
| Crossover_Reverse_Lunge | mobility | Glutes · Quads, hamstrings |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Crunch_-_Hands_Overhead | core | Abs | Crunch | usable |
| Dancers_Stretch | mobility | Lower back · Outer hips, glutes |  | held: no deck slot: mobility is not a swap ladder |
| Decline_Push-Up | horizontal push | Chest · Front delts, triceps |  | held: gear added by hand: flat_bench or adjustable_bench; shoulder part set by hand; photo note: feet up on a box; a bench serves; unsure at the photo pre check: Feet are on a box; the gear says bench. |
| Dips_-_Chest_Version | horizontal push | Chest · Front delts, triceps |  | held: gear named by hand: the source says "other" |
| Double_Kettlebell_Push_Press | power | Front delts · Calves, quads, triceps |  | held: no deck slot: power is not a swap ladder; load unknown: the logger cannot count it |
| Double_Leg_Butt_Kick | cardio | Hamstrings · Glutes, calves |  | held: no deck slot: cardio is not a swap ladder; muscles corrected by hand |
| Drag_Curl | biceps | Biceps · Forearms |  | held: pattern disagrees with the source mechanic: compound, a biceps move is isolation |
| Dumbbell_Alternate_Bicep_Curl | biceps | Biceps · Forearms |  | usable |
| Dumbbell_Bench_Press_with_Neutral_Grip | horizontal push | Chest · Front delts, triceps |  | usable |
| Dumbbell_Floor_Press | horizontal push | Triceps · Chest, front delts |  | held: unsure at the photo pre check: Listed with triceps first and chest second; most would call it a chest press. |
| Dumbbell_Incline_Row | horizontal pull | Mid back · Biceps, forearms, lats, rear delts |  | held: photo note: chest on an incline bench |
| Dumbbell_Lying_One-Arm_Rear_Lateral_Raise | rear delt | Rear delts · Mid back |  | held: gear added by hand: adjustable_bench |
| Dumbbell_Lying_Pronation | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| Dumbbell_Lying_Rear_Lateral_Raise | rear delt | Rear delts |  | held: gear added by hand: adjustable_bench |
| Dumbbell_Lying_Supination | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| Dumbbell_One-Arm_Shoulder_Press | vertical push | Front delts · Triceps |  | usable |
| Dumbbell_One-Arm_Upright_Row | lateral delt | Side delts · Biceps, traps |  | held: pattern disagrees with the source mechanic: compound, a lateral delt move is isolation |
| Dumbbell_Prone_Incline_Curl | biceps | Biceps |  | usable |
| Dumbbell_Scaption | accessory | Front delts · Traps |  | held: no deck slot: accessory is not a swap ladder; shoulder part set by hand |
| Dumbbell_Seated_One-Leg_Calf_Raise | calves | Calves |  | held: gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| Dumbbell_Side_Bend | core | Abs | nothing | held: load set by hand: single; abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle; unsure at the photo pre check: A side bend works the obliques; listed as abs. |
| Dumbbell_Squat_To_A_Bench | squat | Quads · Calves, glutes, hamstrings, lower back |  | held: unsure at the photo pre check: The photos show a small stool, not a bench. |
| Dumbbell_Tricep_Extension_-Pronated_Grip | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Dynamic_Back_Stretch | mobility | Lats |  | held: no deck slot: mobility is not a swap ladder |
| Dynamic_Chest_Stretch | mobility | Chest · Mid back |  | held: no deck slot: mobility is not a swap ladder |
| Elbow_to_Knee | core | Abs | flexing the spine | held: abs or obliques not sure: it crunches to one side or twists and its steps never name the abs, a person sets the muscle |
| Elbows_Back | mobility | Chest · Front delts |  | held: no deck slot: mobility is not a swap ladder; shoulder part set by hand |
| Elevated_Cable_Rows | horizontal pull | Lats · Mid back, traps |  | held: gear added by hand: flat_bench or adjustable_bench; photo note: seated on a bench in front of a low pulley |
| External_Rotation | accessory | Rotator cuff |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench; load set by hand: single; no sure primary muscle |
| External_Rotation_with_Band | accessory | Rotator cuff |  | held: no deck slot: accessory is not a swap ladder; no sure primary muscle |
| External_Rotation_with_Cable | accessory | Rotator cuff |  | held: no deck slot: accessory is not a swap ladder; no sure primary muscle |
| Fast_Skipping | cardio | Quads · Outer hips, inner thighs, calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder |
| Flat_Bench_Lying_Leg_Raise | core | Abs | Leg Raise | usable |
| Flexor_Incline_Dumbbell_Curls | biceps | Biceps |  | usable |
| Floor_Press | horizontal push | Triceps · Chest, front delts |  | held: unsure at the photo pre check: Listed with triceps first and chest second; done inside a rack. |
| Freehand_Jump_Squat | power | Quads · Calves, glutes, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Frog_Hops | power | Quads · Calves, glutes, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Frog_Sit-Ups | core | Abs | Sit-Ups | usable |
| Front_Cable_Raise | accessory | Front delts |  | held: no deck slot: accessory is not a swap ladder |
| Front_Dumbbell_Raise | accessory | Front delts |  | held: no deck slot: accessory is not a swap ladder |
| Front_Incline_Dumbbell_Raise | accessory | Front delts |  | held: no deck slot: accessory is not a swap ladder |
| Front_Leg_Raises | mobility | Hamstrings |  | held: no deck slot: mobility is not a swap ladder; photo note: a hand on a chair for balance; a wall works |
| Front_Squat_Clean_Grip | squat | Quads · Abs, glutes, hamstrings |  | usable |
| Front_Squats_With_Two_Kettlebells | squat | Quads · Calves, glutes |  | held: load unknown: the logger cannot count it |
| Full_Range-Of-Motion_Lat_Pulldown | vertical pull | Lats · Biceps, mid back, rear delts |  | usable |
| Groin_and_Back_Stretch | mobility | Inner thighs |  | held: no deck slot: mobility is not a swap ladder |
| Hammer_Grip_Incline_DB_Bench_Press | horizontal push | Chest · Front delts, triceps |  | usable |
| Hip_Circles_prone | mobility | Outer hips · Inner thighs |  | held: no deck slot: mobility is not a swap ladder |
| Hug_Knees_To_Chest | mobility | Lower back · Glutes |  | held: no deck slot: mobility is not a swap ladder |
| Inchworm | mobility | Hamstrings |  | held: no deck slot: mobility is not a swap ladder |
| Incline_Barbell_Triceps_Extension | triceps | Triceps · Forearms |  | usable |
| Incline_Dumbbell_Bench_With_Palms_Facing_In | horizontal push | Chest · Front delts, triceps |  | usable |
| Incline_Dumbbell_Flyes_-_With_A_Twist | chest isolation | Chest · Front delts |  | held: pattern disagrees with the source mechanic: compound, a chest isolation move is isolation |
| Incline_Dumbbell_Press | horizontal push | Chest · Front delts, triceps |  | usable |
| Incline_Hammer_Curls | biceps | Biceps |  | usable |
| Incline_Inner_Biceps_Curl | biceps | Biceps |  | held: pattern disagrees with the source force: none, a biceps move pulls |
| Janda_Sit-Up | core | Abs | Sit-Up | usable |
| Jogging_Treadmill | cardio | Quads · Glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Kettlebell_Arnold_Press | vertical push | Front delts · Triceps |  | usable |
| Kettlebell_Dead_Clean | power | Hamstrings · Calves, glutes, lower back, quads, traps |  | held: no deck slot: power is not a swap ladder |
| Kettlebell_Figure_8 | core | Abs · Hamstrings | nothing | held: abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle |
| Kettlebell_Hang_Clean | power | Hamstrings · Calves, glutes, lower back, traps |  | held: no deck slot: power is not a swap ladder |
| Kettlebell_One-Legged_Deadlift | hinge | Hamstrings · Glutes, lower back |  | usable |
| Kettlebell_Pass_Between_The_Legs | core | Abs · Glutes, hamstrings | nothing | held: abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle |
| Kettlebell_Seated_Press | vertical push | Front delts · Triceps |  | usable |
| Kettlebell_Seesaw_Press | vertical push | Front delts · Triceps |  | held: load unknown: the logger cannot count it |
| Kettlebell_Sumo_High_Pull | power | Traps · Inner thighs, glutes, hamstrings, quads, side delts |  | held: no deck slot: power is not a swap ladder; shoulder part set by hand |
| Kettlebell_Thruster | power | Front delts · Quads, triceps |  | held: no deck slot: power is not a swap ladder |
| Kettlebell_Windmill | core | Abs · Glutes, hamstrings, triceps | nothing | held: abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle |
| Knee_Across_The_Body | mobility | Glutes · Outer hips, lower back |  | held: no deck slot: mobility is not a swap ladder |
| Knee_Hip_Raise_On_Parallel_Bars | core | Abs | lift your legs | held: gear named by hand: the source says "other" |
| Knee_Tuck_Jump | power | Quads · Glutes, calves, hamstrings |  | held: no deck slot: power is not a swap ladder; muscles corrected by hand |
| Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists | core | Abs | Crunch | held: obliques named in its own name or steps but not among its muscles |
| Kneeling_Cable_Triceps_Extension | triceps | Triceps |  | held: unsure at the photo pre check: He kneels at a bench; only the cable is listed. |
| Kneeling_Forearm_Stretch | mobility | Forearms |  | held: no deck slot: mobility is not a swap ladder |
| Lateral_Bound | power | Inner thighs · Outer hips, calves, glutes, hamstrings, quads |  | held: no deck slot: power is not a swap ladder; unsure at the photo pre check: Listed with inner thighs as the main muscle for a side jump. |
| Leg-Up_Hamstring_Stretch | mobility | Hamstrings |  | held: no deck slot: mobility is not a swap ladder |
| Leg_Lift | glutes | Glutes · Hamstrings |  | held: photo note: a hand on a bench for balance; anything steady works |
| Leg_Pull-In | core | Abs | pull your upper thighs into | usable |
| Leverage_Shoulder_Press | vertical push | Front delts · Triceps |  | held: gear named by hand: the source says "machine" |
| Low_Cable_Triceps_Extension | triceps | Triceps |  | held: unsure at the photo pre check: Done lying on a bench; only the cable is listed. |
| Lying_Cable_Curl | biceps | Biceps |  | usable |
| Lying_Close-Grip_Barbell_Triceps_Press_To_Chin | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Lying_One-Arm_Lateral_Raise | lateral delt | Side delts |  | held: gear added by hand: flat_bench or adjustable_bench |
| Lying_Rear_Delt_Raise | rear delt | Rear delts |  | held: gear added by hand: flat_bench or adjustable_bench |
| Lying_Supine_Dumbbell_Curl | biceps | Biceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Middle_Back_Stretch | mobility | Mid back · Abs, lats, lower back |  | held: no deck slot: mobility is not a swap ladder |
| Mountain_Climbers | cardio | Quads · Chest, hamstrings |  | held: no deck slot: cardio is not a swap ladder; shoulder part set by hand |
| Narrow_Stance_Squats | squat | Quads · Calves, glutes, hamstrings, lower back |  | usable |
| Oblique_Crunches | core | Abs | Crunches | held: obliques named in its own name or steps but not among its muscles; abs or obliques not sure: it crunches to one side or twists and its steps never name the abs, a person sets the muscle |
| Oblique_Crunches_-_On_The_Floor | core | Abs | Crunches | held: obliques named in its own name or steps but not among its muscles |
| On_Your_Side_Quad_Stretch | mobility | Quads |  | held: no deck slot: mobility is not a swap ladder |
| One-Arm_Flat_Bench_Dumbbell_Flye | chest isolation | Chest |  | usable |
| One-Arm_Incline_Lateral_Raise | lateral delt | Side delts |  | usable |
| One-Arm_Kettlebell_Clean | power | Hamstrings · Glutes, lower back, traps |  | held: no deck slot: power is not a swap ladder |
| One-Arm_Kettlebell_Floor_Press | horizontal push | Chest · Triceps |  | usable |
| One-Arm_Kettlebell_Military_Press_To_The_Side | vertical push | Front delts · Triceps |  | usable |
| One-Arm_Kettlebell_Push_Press | power | Front delts · Calves, quads, triceps |  | held: no deck slot: power is not a swap ladder |
| One-Arm_Kettlebell_Row | horizontal pull | Mid back · Biceps, lats |  | usable |
| One-Arm_Kettlebell_Swings | hinge | Hamstrings · Calves, glutes, lower back |  | held: shoulder part set by hand; no source instructions: nothing to check the muscles against |
| One-Arm_Long_Bar_Row | horizontal pull | Mid back · Biceps, lats |  | held: photo note: dark but the bar end row is clear |
| One-Arm_Side_Laterals | lateral delt | Side delts |  | held: photo note: the free hand holds a bench for balance; anything steady works |
| One_Arm_Against_Wall | mobility | Lats |  | held: no deck slot: mobility is not a swap ladder |
| One_Arm_Dumbbell_Bench_Press | horizontal push | Chest · Front delts, triceps |  | usable |
| One_Arm_Lat_Pulldown | vertical pull | Lats · Biceps, mid back |  | usable |
| One_Arm_Pronated_Dumbbell_Triceps_Extension | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| One_Arm_Supinated_Dumbbell_Triceps_Extension | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| One_Half_Locust | mobility | Quads · Chest |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand; unsure at the photo pre check: The two photos do not clearly show one movement; muscles listed as quads and chest. |
| One_Handed_Hang | mobility | Lats · Biceps |  | held: no deck slot: mobility is not a swap ladder; gear named by hand: the source says "other" |
| One_Knee_To_Chest | mobility | Glutes · Hamstrings, lower back |  | held: no deck slot: mobility is not a swap ladder |
| Overhead_Stretch | mobility | Lats · Triceps, chest |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Pallof_Press | core | Abs | nothing | held: abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle; unsure at the photo pre check: Dark photos; the cable is hard to see. |
| Pallof_Press_With_Rotation | core | Abs | nothing | held: abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle |
| Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder |
| Palms-Down_Wrist_Curl_Over_A_Bench | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder |
| Palms-Up_Barbell_Wrist_Curl_Over_A_Bench | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder |
| Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder |
| Pelvic_Tilt_Into_Bridge | mobility | Lower back |  | held: no deck slot: mobility is not a swap ladder |
| Plie_Dumbbell_Squat | squat | Quads · Abs, calves, glutes, hamstrings |  | held: load set by hand: single |
| Plyo_Push-up | power | Chest · Front delts, triceps |  | held: no deck slot: power is not a swap ladder; shoulder part set by hand |
| Push-Ups_-_Close_Triceps_Position | triceps | Triceps · Chest, front delts |  | held: pattern disagrees with the source mechanic: compound, a triceps move is isolation; shoulder part set by hand |
| Push_Up_to_Side_Plank | horizontal push | Chest · Abs, front delts, triceps |  | held: shoulder part set by hand |
| Rack_Pulls | hinge | Lower back · Forearms, glutes, hamstrings, traps |  | usable |
| Rear_Leg_Raises | mobility | Glutes · Hamstrings |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Recumbent_Bike | cardio | Quads · Calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Reverse_Barbell_Curl | biceps | Biceps · Forearms |  | usable |
| Reverse_Cable_Curl | biceps | Biceps · Forearms |  | usable |
| Reverse_Flyes_With_External_Rotation | rear delt | Rear delts |  | held: gear added by hand: adjustable_bench; photo note: lying face down on an incline bench |
| Reverse_Grip_Bent-Over_Rows | horizontal pull | Mid back · Biceps, lats, rear delts |  | usable |
| Reverse_Grip_Triceps_Pushdown | triceps | Triceps |  | usable |
| Rocket_Jump | power | Quads · Calves, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Rocking_Standing_Calf_Raise | calves | Calves |  | usable |
| Rowing_Stationary | cardio | Quads · Biceps, calves, glutes, hamstrings, lower back, mid back |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Runners_Stretch | mobility | Hamstrings · Calves |  | held: no deck slot: mobility is not a swap ladder |
| Running_Treadmill | cardio | Quads · Calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Scapular_Pull-Up | accessory | Traps · Lats, mid back |  | held: no deck slot: accessory is not a swap ladder |
| Scissor_Kick | core | Abs | lift your legs | held: pattern disagrees with the source category: stretching |
| Scissors_Jump | power | Quads · Glutes, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Seated_Band_Hamstring_Curl | hamstrings isolation | Hamstrings |  | held: gear named by hand: the source says "other"; photo note: seated on a bench, band anchored in front |
| Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Bent-Over_Rear_Delt_Raise | rear delt | Rear delts |  | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Cable_Shoulder_Press | vertical push | Front delts · Triceps |  | held: gear added by hand: adjustable_bench; photo note: seated on an upright adjustable bench between the cables |
| Seated_Dumbbell_Curl | biceps | Biceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Dumbbell_Inner_Biceps_Curl | biceps | Biceps |  | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Dumbbell_Palms-Down_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Dumbbell_Palms-Up_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Flat_Bench_Leg_Pull-In | core | Abs | Bring the knees in toward | usable |
| Seated_Floor_Hamstring_Stretch | mobility | Hamstrings · Calves |  | held: no deck slot: mobility is not a swap ladder |
| Seated_Leg_Tucks | core | Abs | Bring the knees in toward | usable |
| Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_One-arm_Cable_Pulley_Rows | horizontal pull | Mid back · Biceps, lats, traps |  | usable |
| Seated_Overhead_Stretch | mobility | Obliques |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Seated_Palm-Up_Barbell_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Palms-Down_Barbell_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Triceps_Press | triceps | Triceps |  | held: gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| See-Saw_Press_Alternating_Side_Press | vertical push | Front delts · Abs, triceps |  | usable |
| Shotgun_Row | horizontal pull | Lats · Biceps, mid back |  | usable |
| Shoulder_Press_-_With_Bands | vertical push | Front delts · Triceps |  | usable |
| Shoulder_Stretch | mobility | Rear delts |  | held: no deck slot: mobility is not a swap ladder; shoulder part set by hand |
| Side-Lying_Floor_Stretch | mobility | Lats |  | held: no deck slot: mobility is not a swap ladder |
| Side_Jackknife | core | Abs | nothing | held: no source instructions: nothing to check the muscles against; abs not shown by its own name or steps: no curl, leg raise, rollout or plank, a person sets the muscle |
| Side_Laterals_to_Front_Raise | lateral delt | not sure |  | held: shoulder part not sure: the move raises the arm both ways, a person sets it; no sure primary muscle |
| Side_Leg_Raises | mobility | Outer hips |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand; photo note: a hand on a chair for balance; a wall works |
| Side_Lying_Groin_Stretch | mobility | Inner thighs · Hamstrings |  | held: no deck slot: mobility is not a swap ladder |
| Side_Neck_Stretch | mobility | Neck |  | held: no deck slot: mobility is not a swap ladder |
| Side_Standing_Long_Jump | power | Quads · Calves, glutes, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Side_Wrist_Pull | mobility | Lats · Forearms |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Single_Leg_Butt_Kick | cardio | Hamstrings · Calves |  | held: no deck slot: cardio is not a swap ladder; muscles corrected by hand |
| Sit_Squats | mobility | Quads · Outer hips, glutes, hamstrings |  | held: no deck slot: mobility is not a swap ladder |
| Smith_Machine_Behind_the_Back_Shrug | accessory | Traps |  | held: no deck slot: accessory is not a swap ladder; gear named by hand: the source says "machine"; shoulder part set by hand |
| Smith_Machine_Close-Grip_Bench_Press | triceps | Triceps · Chest, front delts |  | held: pattern disagrees with the source mechanic: compound, a triceps move is isolation; gear named by hand: the source says "machine" |
| Smith_Machine_Incline_Bench_Press | horizontal push | Chest · Front delts, triceps |  | held: gear named by hand: the source says "machine" |
| Smith_Machine_One-Arm_Upright_Row | lateral delt | Side delts · Biceps, traps |  | held: pattern disagrees with the source mechanic: compound, a lateral delt move is isolation; gear named by hand: the source says "machine" |
| Spider_Crawl | core | Abs · Chest, triceps | bring the knee toward | held: unsure at the photo pre check: Dark photos with dumbbells on the floor; the move is hard to read. |
| Split_Jump | power | Quads · Calves, glutes, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Squats_-_With_Bands | squat | Quads · Calves, glutes, hamstrings, lower back |  | usable |
| Stairmaster | cardio | Quads · Calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Standing_Alternating_Dumbbell_Press | vertical push | Front delts · Triceps |  | usable |
| Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension | triceps | Triceps |  | usable |
| Standing_Cable_Chest_Press | horizontal push | Chest · Front delts, triceps |  | usable |
| Standing_Dumbbell_Press | vertical push | Front delts · Triceps |  | usable |
| Standing_Dumbbell_Reverse_Curl | biceps | Biceps · Forearms |  | usable |
| Standing_Dumbbell_Triceps_Extension | triceps | Triceps |  | held: load set by hand: single |
| Standing_Dumbbell_Upright_Row | accessory | Traps · Biceps, side delts |  | held: no deck slot: accessory is not a swap ladder |
| Standing_Hip_Circles | mobility | Outer hips · Inner thighs |  | held: no deck slot: mobility is not a swap ladder |
| Standing_Inner-Biceps_Curl | biceps | Biceps |  | usable |
| Standing_Lateral_Stretch | mobility | Obliques |  | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Standing_Long_Jump | power | Quads · Calves, glutes, hamstrings |  | held: no deck slot: power is not a swap ladder |
| Standing_Low-Pulley_One-Arm_Triceps_Extension | triceps | Triceps · Chest |  | held: shoulder part set by hand |
| Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench | biceps | Biceps |  | usable |
| Standing_Overhead_Barbell_Triceps_Extension | triceps | Triceps |  | held: shoulder part set by hand |
| Standing_Palm-In_One-Arm_Dumbbell_Press | vertical push | Front delts · Triceps |  | usable |
| Standing_Palms-In_Dumbbell_Press | vertical push | Front delts · Triceps |  | usable |
| Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl | accessory | Forearms |  | held: no deck slot: accessory is not a swap ladder |
| Standing_Pelvic_Tilt | mobility | Lower back · Glutes |  | held: no deck slot: mobility is not a swap ladder; unsure at the photo pre check: The movement is very small and hard to see in the photos. |
| Standing_Soleus_And_Achilles_Stretch | mobility | Calves |  | held: no deck slot: mobility is not a swap ladder |
| Standing_Toe_Touches | mobility | Hamstrings · Calves |  | held: no deck slot: mobility is not a swap ladder |
| Star_Jump | power | Quads · Calves, glutes, hamstrings |  | held: no deck slot: power is not a swap ladder; shoulder part set by hand |
| Straight-Arm_Dumbbell_Pullover | vertical pull | Lats · Chest, triceps |  | held: gear added by hand: flat_bench or adjustable_bench; load set by hand: single; muscles corrected by hand |
| Superman | core | Lower back · Glutes, hamstrings |  | held: pattern disagrees with the source category: stretching |
| Tate_Press | triceps | Triceps · Chest, front delts |  | held: gear added by hand: flat_bench or adjustable_bench |
| The_Straddle | mobility | Hamstrings · Inner thighs, calves |  | held: no deck slot: mobility is not a swap ladder |
| Toe_Touchers | core | Abs | lift your torso | held: pattern disagrees with the source category: stretching |
| Trail_Running_Walking | cardio | Quads · Calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder |
| Tricep_Side_Stretch | mobility | Triceps |  | held: no deck slot: mobility is not a swap ladder |
| Triceps_Pushdown_-_V-Bar_Attachment | triceps | Triceps |  | usable |
| Triceps_Stretch | mobility | Triceps · Lats |  | held: no deck slot: mobility is not a swap ladder |
| Tuck_Crunch | core | Abs | Crunch | usable |
| Two-Arm_Kettlebell_Military_Press | vertical push | Front delts · Triceps |  | held: load unknown: the logger cannot count it |
| Two-Arm_Kettlebell_Row | horizontal pull | Mid back · Biceps, lats |  | held: load unknown: the logger cannot count it |
| Upper_Back-Leg_Grab | mobility | Hamstrings · Lower back, mid back |  | held: no deck slot: mobility is not a swap ladder |
| Upper_Back_Stretch | mobility | Mid back |  | held: no deck slot: mobility is not a swap ladder |
| Upright_Barbell_Row | lateral delt | Side delts · Traps |  | held: pattern disagrees with the source mechanic: compound, a lateral delt move is isolation |
| Upright_Cable_Row | accessory | Traps · Side delts |  | held: no deck slot: accessory is not a swap ladder |
| Upright_Row_-_With_Bands | accessory | Traps · Side delts |  | held: no deck slot: accessory is not a swap ladder |
| Vertical_Swing | power | Hamstrings · Glutes, quads |  | held: no deck slot: power is not a swap ladder; load set by hand: single |
| Walking_Treadmill | cardio | Quads · Calves, glutes, hamstrings |  | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Wide-Grip_Barbell_Bench_Press | horizontal push | Chest · Front delts, triceps |  | usable |
| Wide-Grip_Standing_Barbell_Curl | biceps | Biceps |  | usable |
| Wide_Stance_Barbell_Squat | squat | Quads · Calves, glutes, hamstrings, lower back |  | usable |
| Wide_Stance_Stiff_Legs | hinge | Hamstrings · Inner thighs, glutes, lower back |  | held: pattern disagrees with the source category: olympic weightlifting |
| Worlds_Greatest_Stretch | mobility | Hamstrings · Calves, glutes, quads |  | held: no deck slot: mobility is not a swap ladder |
| Wrist_Circles | mobility | Forearms |  | held: no deck slot: mobility is not a swap ladder |
| Zottman_Curl | biceps | Biceps · Forearms |  | usable |
