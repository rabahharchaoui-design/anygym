1. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) assigns every exercise with “cable” in its name the same machine ID. At a gym with two stations using different stack increments, configuring one also changes the picker for the other. The app can offer and save a pin weight unavailable on the station used.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and attach its settings and saved loads to that ID.

2. **MAJOR — STILL OPEN: Clearing the dumbbell range leaves the old range available.**  
   [useEquipmentEdit.ts:32](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:32) ignores the undefined value emitted when a range field is cleared or becomes invalid. The previous range remains saved, so the workout picker can offer an old dumbbell weight after the user has removed or begun changing the rack information.  
   **Fix:** Pass `null` to `setGymEquipment` when the range is cleared or invalid, and make the picker unavailable until a valid range is saved.

3. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:118](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:118). A Log submission is marked locally before its durable registration. If another context finishes the workout in that interval, Finish can see no unresolved submission and save without the checked set. The later Log encounters an ended workout. This is a source-level race; I did not reproduce the timing on a phone.  
   **Fix:** Register submissions while holding the session lock and checking that the workout is active. Under the same lock, have Finish reconcile submissions against commit and cancellation receipts and refuse unresolved ones; include that state in Finish Undo.

4. **MAJOR — STILL OPEN: A recovered failed Log looks like an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239). If the app is killed after a Log is journaled but before it commits, recovery preserves the values, but the row returns unchecked without explaining that the earlier submission needs retrying. The lifter can believe the set was recorded when it is absent from history. Finish does detect unresolved rows.  
   **Fix:** Carry the recovered submission status into the row UI and show “Not saved yet · Try again,” clearing it only after the preserved payload commits.

5. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76). The displayed set count includes drop sets, but the best-set selector excludes them whenever a normal work set exists. A 50 lb × 8 work set and a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or label the selection explicitly as the best normal work set.

6. **MINOR — STILL OPEN: Warm-up-only sessions count in History’s weekly total.**  
   [historyFeed.ts:27](/Users/rabah/projects/anygym/src/screens/history/historyFeed.ts:27) counts every finished workout row. A session containing only a warm-up can make History say “This week: 1 workout,” although SPEC 17.1 says warm-ups alone do not count.  
   **Fix:** Keep the session visible in History, but include it in this weekly workout count only if it has at least one non-warm-up set.

This was a read-only source review; I did not edit files, run tests, or reproduce the timing and recovery cases on an iPhone. The traced load constructors retain the unit, bar or machine base, plate sides and stack add-ons. Plate inventory records enabled sizes rather than quantities, so the app cannot establish that enough plates of a size are physically available; I have not classified that as a bug because the specified inventory is a size toggle.

The earlier wrong-unit dumbbell cache and revision-only draft reconciliation findings have corresponding fixes in the current source, so I have not repeated them.