I found **eight issues in completed functionality**, all previously reported and still present in the current source. The highest weight risks are machine settings that can describe a different piece of equipment. The cross-context saving race is source-traced; I did not reproduce its timing on an iPhone.

1. **MAJOR — STILL OPEN: Machine settings identify the exercise, not the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise share a starting resistance, plate-side count or stack increment even when the machines differ. An unanswered cable exercise can also inherit a shared cable answer. The app can calculate and save a total for the wrong machine.  
   **Exact fix:** Give each physical machine a stable, gym-specific ID; let the user select it; and associate its settings and saved loads with that ID. Treat inherited settings as unconfirmed until verified for that machine.

2. **MAJOR — STILL OPEN: Stack increments are assumed without first-use confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   A new stack uses the gym default while the question is closed. On a stack marked in 10 lb increments, the picker can offer and save a 35 lb pin that does not exist.  
   **Exact fix:** Require the user to confirm or enter the machine’s increment before offering loggable pins. Present the gym default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   The save handler ignores an incomplete or invalid range, leaving the old range saved. “Looks right” can remain enabled, and the workout picker can offer weights from the previous rack.  
   **Exact fix:** Clear both the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)  
   A check is marked locally before its submission is durably registered. If another context finishes the workout in that interval, Finish can save without that set. This race is inferred from the code; its timing has not been reproduced on a phone.  
   **Exact fix:** Register each submitted payload under the same cross-context session lock as Finish, after verifying the workout is active. Keep the row pending until registration succeeds; if Finish wins, retain its values and tell the user the set was not accepted.

5. **MAJOR — STILL OPEN: An interrupted submission returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before its set commits, recovery retains the values but presents an ordinary unchecked row. The user can believe the earlier check saved the lift, although it remains absent unless retried. Finish separately detects unresolved submissions.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after it commits or is explicitly cancelled.

6. **MINOR — STILL OPEN: A valid dumbbell weight can be displayed as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The stored load retains 3.125 lb per hand, but the app displays **3.1 lb**.  
   **Exact fix:** Display exact user-entered and generated rack weights without rounding them to one decimal. Use rounded formatting only for values explicitly identified as approximations.

7. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

8. **MINOR — STILL OPEN: Cross-unit “same weight” comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. For example, 100.01 lb and 45.37 kg can compare as the same in one order and different in the other, affecting rep records or progression.  
   **Exact fix:** Convert both loads to one fixed unit before applying a fixed tolerance, and use it consistently in record and progression comparisons.

The traced load constructors snapshot the unit, bar or machine base, plates, side count, collars and stack add-ons. Plate inventory tracks enabled **sizes**, not quantities, so it cannot establish whether enough plates are physically available; the specification defines size toggles, so I have not classified that limitation as a defect.

This was a read-only source review. I made no edits, did not run tests, and did not perform physical iPhone testing.