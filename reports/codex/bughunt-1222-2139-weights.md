The most consequential weight risks are machine settings applied to the wrong physical station and stack pins offered before their increments are confirmed. Both can produce a saved number that does not describe the equipment used.

1. **MAJOR — STILL OPEN: Machine settings identify an exercise, not a physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two stations used for the same exercise share settings even when their starting resistance, plate-side count or stack increments differ. An unanswered cable exercise can also inherit an older shared cable setting. The app can calculate and save a load using the wrong station’s settings.  
   **Exact fix:** Give each physical machine a stable gym-specific ID; let the user select it; associate its settings and saved loads with that ID. Require confirmation before applying inherited settings.

2. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:113](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:113)  
   A new stack offers selectable, loggable pins using the gym default while the machine question is closed. For example, it can offer 35 lb for a physical stack with 10 lb increments and no 35 lb pin.  
   **Exact fix:** Require the user to confirm or enter the station’s increment before enabling pin selection; present the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid input is ignored, so the previous range remains saved and “Looks right” can remain enabled. The workout picker can then offer weights from the old rack.  
   **Exact fix:** Clear the saved and remembered range when the fields become incomplete or invalid, and disable confirmation until a valid range is saved or dumbbells are turned off.

4. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the row before its IndexedDB registration completes. If another context finishes in that interval, Finish can miss the submission and save without the set. This race is **source-traced, not reproduced on a phone**.  
   **Exact fix:** Register submissions under the same cross-context session lock as Finish and verify that the workout is active while holding it. Keep the row pending until registration succeeds; if Finish wins, retain the values and say the set was not accepted. Provide equivalent coordination where Web Locks is unavailable.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains the values but displays an ordinary unchecked row. The user may believe the tap saved it; the set is absent unless retried. Finish separately detects unresolved submissions.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

6. **MAJOR — STILL OPEN: Restoring a backup silently drops an unfinished run.**  
   [backup.ts:40](/Users/rabah/projects/anygym/src/db/backup.ts:40)  
   A backup taken during a run can contain its route and progress, but restore filters out the unfinished run. Someone relying on that backup loses the recorded data without warning.  
   **Exact fix:** Restore the run safely paused with its recorded data intact. Until supported, prevent backup during an active run and explain why.

7. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid 2.5–3.75 lb rack with 0.625 lb steps includes a 3.125 lb dumbbell. The load retains 3.125 lb per hand, but the formatter displays **3.1 lb** as though exact.  
   **Exact fix:** Display accepted rack weights exactly, or restrict accepted precision to what the formatter can show. Label rounded conversions as approximate.

8. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

9. **MINOR — STILL OPEN: Cross-unit same-weight comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. For example, 100.01 lb and 45.37 kg can compare as the same resistance in one order and different in the other, affecting rep records or progression decisions.  
   **Exact fix:** Convert both values to one fixed unit before applying a fixed tolerance, and test both argument orders.

The load constructors I traced retain the unit, bar or machine base, plates, collars, side count and stack add-ons in the saved load. Plate inventory records enabled **sizes**, not quantities, so it cannot establish that enough plates are present. I did not count that as a defect: the specification defines size toggles, and the related controls are not marked built.

This was a read-only source review against the specification, completed PLAN items and earlier reports. I did not run the app or tests, inject storage failures, or test on a physical iPhone. No files were edited.