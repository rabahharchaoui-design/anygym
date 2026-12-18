The most consequential weight issues are **unconfirmed stack increments** and **machine settings shared across physical machines**. Both can make a loggable number describe equipment other than the one used. The findings below were reported in earlier Codex reviews and remain present in the current source.

1. **MAJOR — STILL OPEN: Machine settings do not identify the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, not by the machine used. Two machines for the same exercise can therefore share a starting resistance, horn count or stack increment even when they differ. An unanswered cable station can also inherit a shared cable setting. The app can show and save the wrong load.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Treat inherited settings as unconfirmed until checked.

2. **MAJOR — STILL OPEN: Stack increments are assumed before confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The picker uses the gym default while its first-use question starts closed. At a stack that increases by 10 lb, it can offer and save a 35 lb pin that does not exist.  
   **Exact fix:** Ask the user to confirm or enter the machine’s increment before offering loggable pins. Show the gym default only as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   During a gym check, incomplete range input is ignored, leaving the old range saved. “Looks right” can remain enabled, and the picker can subsequently offer weights from the old rack.  
   **Exact fix:** Clear the saved and remembered range when the input becomes incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   There is an interval between marking a Log submission locally and registering it in IndexedDB. If another context finishes the workout in that interval, Finish can save without the checked set. This is a source-traced race; I did not reproduce its timing on an iPhone.  
   **Exact fix:** Register submissions under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the Log was not accepted.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains its values but presents an ordinary unchecked row. The user may believe the earlier tap saved it, although the set is absent unless retried. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit or explicit cancellation.

6. **MINOR — STILL OPEN: A valid custom dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   The range validator accepts values finer than two decimals, but the formatter rounds such values to one decimal. For example, a valid range from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell that displays as **3.1 lb**. The saved value remains 3.125.  
   **Exact fix:** Display accepted rack weights exactly, or restrict input and validation to the precision the app can display. Reserve rounded output for values explicitly marked approximate.

7. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The finish count includes drop sets, while the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it as the best normal work set.

8. **MINOR — STILL OPEN: Cross-unit same-weight comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. Consequently, 100.01 lb and 45.37 kg can compare as the same in one order but different in the other, affecting rep records or progression decisions.  
   **Exact fix:** Convert both loads to one fixed unit before applying a fixed tolerance, and test both argument orders.

The traced load constructors snapshot the unit, bar or machine base, plates, horn count, collars and stack add-ons into the saved load. Plate inventory tracks enabled **sizes**, not quantities; the specification defines size toggles, so I have not classified the inability to verify plate counts as a defect.

This was a read-only source review. I did not edit files, run tests or verify behavior on a physical iPhone. The normal status script writes a log, so I did not run it under the no-edit constraint.