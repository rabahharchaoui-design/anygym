# DECK1: which candidate moves the decks offer without a phone approval

Written by `DECK_CANDIDATES_OUT=reports/deck1-candidates.md npx vitest run src/lib/candidates/__tests__/usable-deck1.test.ts` from `src/lib/candidates/usable.ts` (candidateVerdicts).
A candidate is usable only when every automatic check agrees (pattern against the source category, force and mechanic; gear and load exactly as the source and the name give them; muscles never set or corrected by hand, a sure primary region; both of its own photos in public/exc/<id>/, seen with no note and not on the pre check list; not the same movement and implement as a catalog move). A phone's own Review approvals and rejections still win both ways.

Total 288: usable 83, held 205.

## Usable per pattern

| Pattern | Usable |
| --- | ---: |
| biceps | 17 |
| calves | 1 |
| chest isolation | 1 |
| core | 21 |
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
| no sure primary muscle | 6 |
| pattern disagrees with the source category | 4 |
| obliques named in its own name or steps but not among its muscles | 3 |
| shoulder part not sure | 2 |
| pattern disagrees with the source force | 2 |
| no source instructions | 2 |

## Every candidate

| Candidate | Pattern | Verdict |
| --- | --- | --- |
| 3_4_Sit-Up | core | usable |
| 90_90_Hamstring | mobility | held: no deck slot: mobility is not a swap ladder |
| All_Fours_Quad_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Alternate_Hammer_Curl | biceps | usable |
| Alternate_Heel_Touchers | core | usable |
| Alternate_Incline_Dumbbell_Curl | biceps | usable |
| Alternating_Deltoid_Raise | lateral delt | held: shoulder part not sure: the move raises the arm both ways, a person sets it; no sure primary muscle; unsure at the photo pre check: Filed as a side delt raise but the photos show the arm going forward and overhead (front delts). |
| Alternating_Floor_Press | horizontal push | held: load unknown: the logger cannot count it |
| Alternating_Hang_Clean | power | held: no deck slot: power is not a swap ladder; load unknown: the logger cannot count it |
| Alternating_Kettlebell_Press | vertical push | held: load unknown: the logger cannot count it |
| Alternating_Kettlebell_Row | horizontal pull | held: pattern disagrees with the source mechanic: isolation, a horizontal pull move is compound; load unknown: the logger cannot count it |
| Ankle_Circles | mobility | held: no deck slot: mobility is not a swap ladder |
| Ankle_On_The_Knee | mobility | held: no deck slot: mobility is not a swap ladder |
| Band_Good_Morning | hinge | held: unsure at the photo pre check: The band is hard to see in the photos; kettlebells sit in the frame. |
| Band_Pull_Apart | rear delt | usable |
| Band_Skull_Crusher | triceps | held: unsure at the photo pre check: Done lying on a bench, but only a band is listed as gear. |
| Barbell_Ab_Rollout_-_On_Knees | core | usable |
| Barbell_Full_Squat | squat | usable |
| Barbell_Hack_Squat | squat | usable |
| Barbell_Rear_Delt_Row | rear delt | held: pattern disagrees with the source mechanic: compound, a rear delt move is isolation |
| Barbell_Seated_Calf_Raise | calves | held: gear added by hand: flat_bench or adjustable_bench |
| Barbell_Shoulder_Press | vertical push | held: gear added by hand: adjustable_bench |
| Barbell_Shrug | accessory | held: no deck slot: accessory is not a swap ladder |
| Barbell_Shrug_Behind_The_Back | accessory | held: no deck slot: accessory is not a swap ladder |
| Barbell_Side_Bend | core | held: unsure at the photo pre check: A side bend works the obliques; listed as abs and lower back. |
| Barbell_Side_Split_Squat | lunge | usable |
| Barbell_Squat_To_A_Bench | squat | held: unsure at the photo pre check: The photos show a box, not a bench. |
| Barbell_Step_Ups | lunge | held: gear added by hand: flat_bench or adjustable_bench; photo note: steps onto a low platform; a flat bench serves; unsure at the photo pre check: The photos show a box; the gear says bench. |
| Bench_Press_-_With_Bands | horizontal push | held: unsure at the photo pre check: Needs a barbell, rack and bench as well as bands; only bands and a bench are listed. |
| Bent-Arm_Barbell_Pullover | vertical pull | held: gear added by hand: flat_bench or adjustable_bench; shoulder part set by hand |
| Bent-Arm_Dumbbell_Pullover | vertical pull | held: pattern disagrees with the source force: push, a vertical pull move pulls; gear added by hand: flat_bench or adjustable_bench; load set by hand: single; muscles corrected by hand |
| Bent-Knee_Hip_Raise | core | usable |
| Bent_Over_Low-Pulley_Side_Lateral | rear delt | held: shoulder part set by hand |
| Bent_Over_Two-Arm_Long_Bar_Row | horizontal pull | held: photo note: a bar end row with a handle |
| Bent_Over_Two-Dumbbell_Row_With_Palms_In | horizontal pull | usable |
| Bicycling_Stationary | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Butt-Ups | core | usable |
| Cable_Hammer_Curls_-_Rope_Attachment | biceps | usable |
| Cable_Incline_Triceps_Extension | triceps | usable |
| Cable_Internal_Rotation | accessory | held: no deck slot: accessory is not a swap ladder; no sure primary muscle |
| Cable_Lying_Triceps_Extension | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| Cable_One_Arm_Tricep_Extension | triceps | usable |
| Cable_Reverse_Crunch | core | usable |
| Cable_Rope_Rear-Delt_Rows | rear delt | held: pattern disagrees with the source mechanic: compound, a rear delt move is isolation |
| Cable_Shoulder_Press | vertical push | usable |
| Cable_Shrugs | accessory | held: no deck slot: accessory is not a swap ladder |
| Cable_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder |
| Calf_Stretch_Elbows_Against_Wall | mobility | held: no deck slot: mobility is not a swap ladder |
| Calf_Stretch_Hands_Against_Wall | mobility | held: no deck slot: mobility is not a swap ladder |
| Carioca_Quick_Step | cardio | held: no deck slot: cardio is not a swap ladder; unsure at the photo pre check: Listed with inner thighs as the main muscle for a footwork drill. |
| Cat_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Childs_Pose | mobility | held: no deck slot: mobility is not a swap ladder |
| Chin_To_Chest_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Clock_Push-Up | horizontal push | held: shoulder part set by hand |
| Close-Grip_Dumbbell_Press | triceps | held: pattern disagrees with the source mechanic: compound, a triceps move is isolation; gear added by hand: flat_bench or adjustable_bench |
| Close-Grip_EZ_Bar_Curl | biceps | held: photo note: the photos show an EZ bar (the source says barbell) |
| Close-Grip_Standing_Barbell_Curl | biceps | usable |
| Cocoons | core | usable |
| Cross-Body_Crunch | core | usable |
| Cross_Body_Hammer_Curl | biceps | usable |
| Cross_Over_-_With_Bands | chest isolation | held: pattern disagrees with the source mechanic: compound, a chest isolation move is isolation; shoulder part set by hand |
| Crossover_Reverse_Lunge | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Crunch_-_Hands_Overhead | core | usable |
| Dancers_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Decline_Push-Up | horizontal push | held: gear added by hand: flat_bench or adjustable_bench; shoulder part set by hand; photo note: feet up on a box; a bench serves; unsure at the photo pre check: Feet are on a box; the gear says bench. |
| Dips_-_Chest_Version | horizontal push | held: gear named by hand: the source says "other" |
| Double_Kettlebell_Push_Press | power | held: no deck slot: power is not a swap ladder; load unknown: the logger cannot count it |
| Double_Leg_Butt_Kick | cardio | held: no deck slot: cardio is not a swap ladder; muscles corrected by hand |
| Drag_Curl | biceps | held: pattern disagrees with the source mechanic: compound, a biceps move is isolation |
| Dumbbell_Alternate_Bicep_Curl | biceps | usable |
| Dumbbell_Bench_Press_with_Neutral_Grip | horizontal push | usable |
| Dumbbell_Floor_Press | horizontal push | held: unsure at the photo pre check: Listed with triceps first and chest second; most would call it a chest press. |
| Dumbbell_Incline_Row | horizontal pull | held: photo note: chest on an incline bench |
| Dumbbell_Lying_One-Arm_Rear_Lateral_Raise | rear delt | held: gear added by hand: adjustable_bench |
| Dumbbell_Lying_Pronation | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| Dumbbell_Lying_Rear_Lateral_Raise | rear delt | held: gear added by hand: adjustable_bench |
| Dumbbell_Lying_Supination | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| Dumbbell_One-Arm_Shoulder_Press | vertical push | usable |
| Dumbbell_One-Arm_Upright_Row | lateral delt | held: pattern disagrees with the source mechanic: compound, a lateral delt move is isolation |
| Dumbbell_Prone_Incline_Curl | biceps | usable |
| Dumbbell_Scaption | accessory | held: no deck slot: accessory is not a swap ladder; shoulder part set by hand |
| Dumbbell_Seated_One-Leg_Calf_Raise | calves | held: gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| Dumbbell_Side_Bend | core | held: load set by hand: single; unsure at the photo pre check: A side bend works the obliques; listed as abs. |
| Dumbbell_Squat_To_A_Bench | squat | held: unsure at the photo pre check: The photos show a small stool, not a bench. |
| Dumbbell_Tricep_Extension_-Pronated_Grip | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| Dynamic_Back_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Dynamic_Chest_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Elbow_to_Knee | core | usable |
| Elbows_Back | mobility | held: no deck slot: mobility is not a swap ladder; shoulder part set by hand |
| Elevated_Cable_Rows | horizontal pull | held: gear added by hand: flat_bench or adjustable_bench; photo note: seated on a bench in front of a low pulley |
| External_Rotation | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench; load set by hand: single; no sure primary muscle |
| External_Rotation_with_Band | accessory | held: no deck slot: accessory is not a swap ladder; no sure primary muscle |
| External_Rotation_with_Cable | accessory | held: no deck slot: accessory is not a swap ladder; no sure primary muscle |
| Fast_Skipping | cardio | held: no deck slot: cardio is not a swap ladder |
| Flat_Bench_Lying_Leg_Raise | core | usable |
| Flexor_Incline_Dumbbell_Curls | biceps | usable |
| Floor_Press | horizontal push | held: unsure at the photo pre check: Listed with triceps first and chest second; done inside a rack. |
| Freehand_Jump_Squat | power | held: no deck slot: power is not a swap ladder |
| Frog_Hops | power | held: no deck slot: power is not a swap ladder |
| Frog_Sit-Ups | core | usable |
| Front_Cable_Raise | accessory | held: no deck slot: accessory is not a swap ladder |
| Front_Dumbbell_Raise | accessory | held: no deck slot: accessory is not a swap ladder |
| Front_Incline_Dumbbell_Raise | accessory | held: no deck slot: accessory is not a swap ladder |
| Front_Leg_Raises | mobility | held: no deck slot: mobility is not a swap ladder; photo note: a hand on a chair for balance; a wall works |
| Front_Squat_Clean_Grip | squat | usable |
| Front_Squats_With_Two_Kettlebells | squat | held: load unknown: the logger cannot count it |
| Full_Range-Of-Motion_Lat_Pulldown | vertical pull | usable |
| Groin_and_Back_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Hammer_Grip_Incline_DB_Bench_Press | horizontal push | usable |
| Hip_Circles_prone | mobility | held: no deck slot: mobility is not a swap ladder |
| Hug_Knees_To_Chest | mobility | held: no deck slot: mobility is not a swap ladder |
| Inchworm | mobility | held: no deck slot: mobility is not a swap ladder |
| Incline_Barbell_Triceps_Extension | triceps | usable |
| Incline_Dumbbell_Bench_With_Palms_Facing_In | horizontal push | usable |
| Incline_Dumbbell_Flyes_-_With_A_Twist | chest isolation | held: pattern disagrees with the source mechanic: compound, a chest isolation move is isolation |
| Incline_Dumbbell_Press | horizontal push | usable |
| Incline_Hammer_Curls | biceps | usable |
| Incline_Inner_Biceps_Curl | biceps | held: pattern disagrees with the source force: none, a biceps move pulls |
| Janda_Sit-Up | core | usable |
| Jogging_Treadmill | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Kettlebell_Arnold_Press | vertical push | usable |
| Kettlebell_Dead_Clean | power | held: no deck slot: power is not a swap ladder |
| Kettlebell_Figure_8 | core | usable |
| Kettlebell_Hang_Clean | power | held: no deck slot: power is not a swap ladder |
| Kettlebell_One-Legged_Deadlift | hinge | usable |
| Kettlebell_Pass_Between_The_Legs | core | usable |
| Kettlebell_Seated_Press | vertical push | usable |
| Kettlebell_Seesaw_Press | vertical push | held: load unknown: the logger cannot count it |
| Kettlebell_Sumo_High_Pull | power | held: no deck slot: power is not a swap ladder; shoulder part set by hand |
| Kettlebell_Thruster | power | held: no deck slot: power is not a swap ladder |
| Kettlebell_Windmill | core | usable |
| Knee_Across_The_Body | mobility | held: no deck slot: mobility is not a swap ladder |
| Knee_Hip_Raise_On_Parallel_Bars | core | held: gear named by hand: the source says "other" |
| Knee_Tuck_Jump | power | held: no deck slot: power is not a swap ladder; muscles corrected by hand |
| Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists | core | held: obliques named in its own name or steps but not among its muscles |
| Kneeling_Cable_Triceps_Extension | triceps | held: unsure at the photo pre check: He kneels at a bench; only the cable is listed. |
| Kneeling_Forearm_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Lateral_Bound | power | held: no deck slot: power is not a swap ladder; unsure at the photo pre check: Listed with inner thighs as the main muscle for a side jump. |
| Leg-Up_Hamstring_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Leg_Lift | glutes | held: photo note: a hand on a bench for balance; anything steady works |
| Leg_Pull-In | core | usable |
| Leverage_Shoulder_Press | vertical push | held: gear named by hand: the source says "machine" |
| Low_Cable_Triceps_Extension | triceps | held: unsure at the photo pre check: Done lying on a bench; only the cable is listed. |
| Lying_Cable_Curl | biceps | usable |
| Lying_Close-Grip_Barbell_Triceps_Press_To_Chin | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| Lying_One-Arm_Lateral_Raise | lateral delt | held: gear added by hand: flat_bench or adjustable_bench |
| Lying_Rear_Delt_Raise | rear delt | held: gear added by hand: flat_bench or adjustable_bench |
| Lying_Supine_Dumbbell_Curl | biceps | held: gear added by hand: flat_bench or adjustable_bench |
| Middle_Back_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Mountain_Climbers | cardio | held: no deck slot: cardio is not a swap ladder; shoulder part set by hand |
| Narrow_Stance_Squats | squat | usable |
| Oblique_Crunches | core | held: obliques named in its own name or steps but not among its muscles |
| Oblique_Crunches_-_On_The_Floor | core | held: obliques named in its own name or steps but not among its muscles |
| On_Your_Side_Quad_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| One-Arm_Flat_Bench_Dumbbell_Flye | chest isolation | usable |
| One-Arm_Incline_Lateral_Raise | lateral delt | usable |
| One-Arm_Kettlebell_Clean | power | held: no deck slot: power is not a swap ladder |
| One-Arm_Kettlebell_Floor_Press | horizontal push | usable |
| One-Arm_Kettlebell_Military_Press_To_The_Side | vertical push | usable |
| One-Arm_Kettlebell_Push_Press | power | held: no deck slot: power is not a swap ladder |
| One-Arm_Kettlebell_Row | horizontal pull | usable |
| One-Arm_Kettlebell_Swings | hinge | held: shoulder part set by hand; no source instructions: nothing to check the muscles against |
| One-Arm_Long_Bar_Row | horizontal pull | held: photo note: dark but the bar end row is clear |
| One-Arm_Side_Laterals | lateral delt | held: photo note: the free hand holds a bench for balance; anything steady works |
| One_Arm_Against_Wall | mobility | held: no deck slot: mobility is not a swap ladder |
| One_Arm_Dumbbell_Bench_Press | horizontal push | usable |
| One_Arm_Lat_Pulldown | vertical pull | usable |
| One_Arm_Pronated_Dumbbell_Triceps_Extension | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| One_Arm_Supinated_Dumbbell_Triceps_Extension | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| One_Half_Locust | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand; unsure at the photo pre check: The two photos do not clearly show one movement; muscles listed as quads and chest. |
| One_Handed_Hang | mobility | held: no deck slot: mobility is not a swap ladder; gear named by hand: the source says "other" |
| One_Knee_To_Chest | mobility | held: no deck slot: mobility is not a swap ladder |
| Overhead_Stretch | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Pallof_Press | core | held: unsure at the photo pre check: Dark photos; the cable is hard to see. |
| Pallof_Press_With_Rotation | core | usable |
| Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench | accessory | held: no deck slot: accessory is not a swap ladder |
| Palms-Down_Wrist_Curl_Over_A_Bench | accessory | held: no deck slot: accessory is not a swap ladder |
| Palms-Up_Barbell_Wrist_Curl_Over_A_Bench | accessory | held: no deck slot: accessory is not a swap ladder |
| Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench | accessory | held: no deck slot: accessory is not a swap ladder |
| Pelvic_Tilt_Into_Bridge | mobility | held: no deck slot: mobility is not a swap ladder |
| Plie_Dumbbell_Squat | squat | held: load set by hand: single |
| Plyo_Push-up | power | held: no deck slot: power is not a swap ladder; shoulder part set by hand |
| Push-Ups_-_Close_Triceps_Position | triceps | held: pattern disagrees with the source mechanic: compound, a triceps move is isolation; shoulder part set by hand |
| Push_Up_to_Side_Plank | horizontal push | held: shoulder part set by hand |
| Rack_Pulls | hinge | usable |
| Rear_Leg_Raises | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Recumbent_Bike | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Reverse_Barbell_Curl | biceps | usable |
| Reverse_Cable_Curl | biceps | usable |
| Reverse_Flyes_With_External_Rotation | rear delt | held: gear added by hand: adjustable_bench; photo note: lying face down on an incline bench |
| Reverse_Grip_Bent-Over_Rows | horizontal pull | usable |
| Reverse_Grip_Triceps_Pushdown | triceps | usable |
| Rocket_Jump | power | held: no deck slot: power is not a swap ladder |
| Rocking_Standing_Calf_Raise | calves | usable |
| Rowing_Stationary | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Runners_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Running_Treadmill | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Scapular_Pull-Up | accessory | held: no deck slot: accessory is not a swap ladder |
| Scissor_Kick | core | held: pattern disagrees with the source category: stretching |
| Scissors_Jump | power | held: no deck slot: power is not a swap ladder |
| Seated_Band_Hamstring_Curl | hamstrings isolation | held: gear named by hand: the source says "other"; photo note: seated on a bench, band anchored in front |
| Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Bent-Over_Rear_Delt_Raise | rear delt | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Cable_Shoulder_Press | vertical push | held: gear added by hand: adjustable_bench; photo note: seated on an upright adjustable bench between the cables |
| Seated_Dumbbell_Curl | biceps | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Dumbbell_Inner_Biceps_Curl | biceps | held: gear added by hand: flat_bench or adjustable_bench |
| Seated_Dumbbell_Palms-Down_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Dumbbell_Palms-Up_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Flat_Bench_Leg_Pull-In | core | usable |
| Seated_Floor_Hamstring_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Seated_Leg_Tucks | core | usable |
| Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_One-arm_Cable_Pulley_Rows | horizontal pull | usable |
| Seated_Overhead_Stretch | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Seated_Palm-Up_Barbell_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Palms-Down_Barbell_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder; gear added by hand: flat_bench or adjustable_bench |
| Seated_Triceps_Press | triceps | held: gear added by hand: flat_bench or adjustable_bench; load set by hand: single |
| See-Saw_Press_Alternating_Side_Press | vertical push | usable |
| Shotgun_Row | horizontal pull | usable |
| Shoulder_Press_-_With_Bands | vertical push | usable |
| Shoulder_Stretch | mobility | held: no deck slot: mobility is not a swap ladder; shoulder part set by hand |
| Side-Lying_Floor_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Side_Jackknife | core | held: no source instructions: nothing to check the muscles against |
| Side_Laterals_to_Front_Raise | lateral delt | held: shoulder part not sure: the move raises the arm both ways, a person sets it; no sure primary muscle |
| Side_Leg_Raises | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand; photo note: a hand on a chair for balance; a wall works |
| Side_Lying_Groin_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Side_Neck_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Side_Standing_Long_Jump | power | held: no deck slot: power is not a swap ladder |
| Side_Wrist_Pull | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Single_Leg_Butt_Kick | cardio | held: no deck slot: cardio is not a swap ladder; muscles corrected by hand |
| Sit_Squats | mobility | held: no deck slot: mobility is not a swap ladder |
| Smith_Machine_Behind_the_Back_Shrug | accessory | held: no deck slot: accessory is not a swap ladder; gear named by hand: the source says "machine"; shoulder part set by hand |
| Smith_Machine_Close-Grip_Bench_Press | triceps | held: pattern disagrees with the source mechanic: compound, a triceps move is isolation; gear named by hand: the source says "machine" |
| Smith_Machine_Incline_Bench_Press | horizontal push | held: gear named by hand: the source says "machine" |
| Smith_Machine_One-Arm_Upright_Row | lateral delt | held: pattern disagrees with the source mechanic: compound, a lateral delt move is isolation; gear named by hand: the source says "machine" |
| Spider_Crawl | core | held: unsure at the photo pre check: Dark photos with dumbbells on the floor; the move is hard to read. |
| Split_Jump | power | held: no deck slot: power is not a swap ladder |
| Squats_-_With_Bands | squat | usable |
| Stairmaster | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Standing_Alternating_Dumbbell_Press | vertical push | usable |
| Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension | triceps | usable |
| Standing_Cable_Chest_Press | horizontal push | usable |
| Standing_Dumbbell_Press | vertical push | usable |
| Standing_Dumbbell_Reverse_Curl | biceps | usable |
| Standing_Dumbbell_Triceps_Extension | triceps | held: load set by hand: single |
| Standing_Dumbbell_Upright_Row | accessory | held: no deck slot: accessory is not a swap ladder |
| Standing_Hip_Circles | mobility | held: no deck slot: mobility is not a swap ladder |
| Standing_Inner-Biceps_Curl | biceps | usable |
| Standing_Lateral_Stretch | mobility | held: no deck slot: mobility is not a swap ladder; muscles corrected by hand |
| Standing_Long_Jump | power | held: no deck slot: power is not a swap ladder |
| Standing_Low-Pulley_One-Arm_Triceps_Extension | triceps | held: shoulder part set by hand |
| Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench | biceps | usable |
| Standing_Overhead_Barbell_Triceps_Extension | triceps | held: shoulder part set by hand |
| Standing_Palm-In_One-Arm_Dumbbell_Press | vertical push | usable |
| Standing_Palms-In_Dumbbell_Press | vertical push | usable |
| Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl | accessory | held: no deck slot: accessory is not a swap ladder |
| Standing_Pelvic_Tilt | mobility | held: no deck slot: mobility is not a swap ladder; unsure at the photo pre check: The movement is very small and hard to see in the photos. |
| Standing_Soleus_And_Achilles_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Standing_Toe_Touches | mobility | held: no deck slot: mobility is not a swap ladder |
| Star_Jump | power | held: no deck slot: power is not a swap ladder; shoulder part set by hand |
| Straight-Arm_Dumbbell_Pullover | vertical pull | held: gear added by hand: flat_bench or adjustable_bench; load set by hand: single; muscles corrected by hand |
| Superman | core | held: pattern disagrees with the source category: stretching |
| Tate_Press | triceps | held: gear added by hand: flat_bench or adjustable_bench |
| The_Straddle | mobility | held: no deck slot: mobility is not a swap ladder |
| Toe_Touchers | core | held: pattern disagrees with the source category: stretching |
| Trail_Running_Walking | cardio | held: no deck slot: cardio is not a swap ladder |
| Tricep_Side_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Triceps_Pushdown_-_V-Bar_Attachment | triceps | usable |
| Triceps_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Tuck_Crunch | core | usable |
| Two-Arm_Kettlebell_Military_Press | vertical push | held: load unknown: the logger cannot count it |
| Two-Arm_Kettlebell_Row | horizontal pull | held: load unknown: the logger cannot count it |
| Upper_Back-Leg_Grab | mobility | held: no deck slot: mobility is not a swap ladder |
| Upper_Back_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Upright_Barbell_Row | lateral delt | held: pattern disagrees with the source mechanic: compound, a lateral delt move is isolation |
| Upright_Cable_Row | accessory | held: no deck slot: accessory is not a swap ladder |
| Upright_Row_-_With_Bands | accessory | held: no deck slot: accessory is not a swap ladder |
| Vertical_Swing | power | held: no deck slot: power is not a swap ladder; load set by hand: single |
| Walking_Treadmill | cardio | held: no deck slot: cardio is not a swap ladder; gear named by hand: the source says "machine" |
| Wide-Grip_Barbell_Bench_Press | horizontal push | usable |
| Wide-Grip_Standing_Barbell_Curl | biceps | usable |
| Wide_Stance_Barbell_Squat | squat | usable |
| Wide_Stance_Stiff_Legs | hinge | held: pattern disagrees with the source category: olympic weightlifting |
| Worlds_Greatest_Stretch | mobility | held: no deck slot: mobility is not a swap ladder |
| Wrist_Circles | mobility | held: no deck slot: mobility is not a swap ladder |
| Zottman_Curl | biceps | usable |
