The most consequential weight risks are unconfirmed stack settings and settings shared between physical machines. Both can make the picker offer a weight that does not match the equipment in use.

1. **MAJOR — STILL OPEN: Machine settings identify the exercise, not the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise share settings even if their starting resistance, plate-side count, or stack increments differ. An unanswered cable exercise can also inherit a shared cable setting. The app can therefore calculate and save a load for the wrong machine.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before using inherited settings.

2. **MAJOR — STILL OPEN: Stack increments are used before confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   A new stack offers loggable pins using the gym default while the first-use question is closed. For example, the app can offer and save 35 lb when the physical stack has 10 lb increments and no 35 lb pin.  
   **Exact fix:** Ask the user to confirm or enter the machine’s increment before enabling pin selection. Present the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   During a gym check, incomplete or invalid range input is ignored, leaving the previous range saved. “Looks right” can remain enabled, and the workout picker can offer weights from the old rack.  
   **Exact fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are turned off.

4. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A row is marked submitted before its IndexedDB registration completes. If another context finishes in that interval, the finished workout can omit the checked set. This is a **source-traced race**; I did not reproduce its timing on an iPhone.  
   **Exact fix:** Register each submission under the same cross-context session lock as Finish, checking that the workout is active. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains its values but presents an ordinary unchecked row. The user may believe the earlier tap saved it, although the set is absent unless retried. Finish separately detects unresolved submissions.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

6. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid 2.5–3.75 lb rack with 0.625 lb steps includes a 3.125 lb dumbbell. The saved load retains 3.125 lb per hand, but the formatter displays **3.1 lb**.  
   **Exact fix:** Display accepted rack weights exactly, or restrict accepted precision to what the formatter can show. Label rounded conversions as approximate.

7. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

8. **MINOR — STILL OPEN: Cross-unit same-weight comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. For example, 100.01 lb and 45.37 kg can compare as the same resistance in one order and different in the other, affecting rep records or progression decisions.  
   **Exact fix:** Convert both values to one fixed unit before applying a fixed tolerance, and test both argument orders.

The load constructors I traced snapshot the unit, bar or machine base, plates, collars, side count, and stack add-ons in saved loads. Plate inventory records enabled **sizes**, not quantities, so it cannot verify that enough plates are physically present. The specification defines size toggles, and PLAN identifies their controls as not built, so I have not counted that limitation as a completed-feature defect.

This was a read-only source review; I did not edit files, run the app or tests, or test on a physical iPhone. The required status script ran, but the read-only environment denied its attempt to write a log.