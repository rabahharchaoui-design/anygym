The weight audit found six issues in completed features. All were reported earlier and are **still open** in the current source. I also found two open saving issues that can cause a checked set to be absent from the record.

1. **MAJOR — STILL OPEN: Machine settings are shared by exercise, not tied to the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise can have different starting resistance, plate sides or stack increments, but use the same settings. An unanswered cable exercise can also inherit an old shared cable answer. The app can consequently calculate and save a total for a different machine.  
   **Exact fix:** Give each physical machine a stable gym-specific ID; let the user select it and associate its settings and saved loads with that ID. Treat inherited settings as unconfirmed until the user verifies them.

2. **MAJOR — STILL OPEN: The stack increment is assumed without first-use confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The picker opens with the gym default and allows pin selection without asking about that stack. For example, it can offer and save a 35 lb pin on a stack that goes up in 10 lb steps.  
   **Exact fix:** Require the user to confirm or enter the machine’s increment before offering loggable pins. Present the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:48](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:48)  
   An incomplete or invalid range is ignored by the save handler. The old range remains saved, so the check can be confirmed and the picker can offer weights from the previous rack.  
   **Exact fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A check is marked locally before its submission is durably registered. If another context finishes the workout in that interval, Finish can save the workout without the checked set. This race is source-traced; I did not reproduce its timing on an iPhone.  
   **Exact fix:** Register the submitted payload under the same cross-context session lock as Finish, after verifying that the workout is active. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted.

5. **MAJOR — STILL OPEN: An interrupted submission returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before its set commits, recovery retains the values but shows an ordinary unchecked row. The user may believe the earlier check saved it, although it will be absent unless retried. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after it commits or is explicitly cancelled.

6. **MINOR — STILL OPEN: A valid custom dumbbell weight can be displayed as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid 2.5–3.75 lb rack with 0.625 lb steps includes a 3.125 lb dumbbell. The stored value retains 3.125 lb per hand, but the app displays **3.1 lb**.  
   **Exact fix:** Display exact user-entered and generated rack weights without rounding them to one decimal. Use approximate formatting only for values explicitly identified as conversions.

7. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it as the best normal work set.

8. **MINOR — STILL OPEN: Cross-unit “same weight” comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. Thus 100.01 lb and 45.37 kg can be considered the same in one order but different in the other, affecting rep records or progression decisions.  
   **Exact fix:** Convert both loads to a fixed unit before applying one fixed tolerance, and test both argument orders in record and progression comparisons.

The traced load constructors preserve snapshots of the unit, bar or machine base, plates, side count, collars and stack add-ons. Plate inventory tracks enabled **sizes**, not quantities, so it cannot establish whether enough plates are physically available; the spec defines size toggles, so I have not classified that limitation as a defect.

This was a read-only source review; I made no edits and did not run tests or reproduce the timing cases on a physical iPhone. The required status command could not be run because it writes a log and this environment is read-only.