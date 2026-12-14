I found six issues in completed features. All were reported earlier and are **STILL OPEN** in the current source. The cross-context saving issue is a source-traced race; I did not reproduce its timing on an iPhone.

1. **MAJOR — STILL OPEN: Machine settings do not identify the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise, so two machines used for the same exercise share an answer even if their starting resistance, plate sides, or stack increments differ. An unanswered cable exercise can also inherit an old shared cable setting. The picker can consequently show and save a load that does not describe the machine used.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and attach its settings and saved loads to that ID. Ask for unknown settings instead of treating another station’s answer as confirmed.

2. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   In the gym check, an incomplete or invalid range is ignored. The old range remains saved, “Looks right” can remain enabled, and the weight picker can offer dumbbells from the old rack.  
   **Exact fix:** Clear both the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

3. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   The row is marked submitted before its IndexedDB registration completes. If another context finishes the workout in that interval, Finish can miss the submission and save the workout without the checked set.  
   **Exact fix:** Admit and durably register each submission under the same cross-context session lock as Finish, after verifying the workout is active. Keep the row visibly pending until registration succeeds, and have Finish refuse unresolved submissions.

4. **MAJOR — STILL OPEN: A recovered failed Log looks like an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If the app closes after a Log reaches the journal but before the set commits, recovery retains its values, but the row returns without a warning that the submission needs retrying. The lifter can believe the earlier check recorded the set when it is absent from history. Finish separately detects unresolved submissions.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after it commits or is explicitly cancelled.

5. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can therefore be presented as “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

6. **MINOR — STILL OPEN: Cross-unit “same weight” comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is `0.01` in the first load’s unit. For example, 100.01 lb and 45.37 kg compare as the same in one order but not the other. This can change whether a rep record or progression treats the sets as being at the same weight.  
   **Exact fix:** Convert both loads to one fixed unit before applying a fixed tolerance, and use it consistently in record and progression comparisons. Test both argument orders.

The load constructors traced retain the unit, bar or machine base, plates, side count, collars, and stack add-ons in saved loads. Plate inventory records enabled sizes rather than quantities, so it cannot verify that enough plates are physically present; the specification calls for size toggles, so I have not classified that limitation as a defect.

This was a read-only source review. I did not edit files, run tests, or reproduce the timing case on a device.