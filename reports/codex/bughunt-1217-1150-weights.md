The review found **eight issues in completed features**, all previously reported and still present in the current source. The most consequential weight risks are unconfirmed or incorrectly shared machine settings. The concurrency finding is source-traced and has not been reproduced on an iPhone.

1. **MAJOR — STILL OPEN: Machine settings are not tied to the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, so two machines used for the same exercise share a starting resistance, side count or stack increment. A cable exercise can also inherit a setting from a different station. The picker can calculate and save the wrong total for the machine actually used.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Treat inherited settings as unconfirmed until verified.

2. **MAJOR — STILL OPEN: A stack increment is assumed before the user confirms it.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The selector starts with the gym default and the first-use question closed. On a 10 lb stack, it can offer and save a 35 lb pin that does not exist.  
   **Exact fix:** Require the user to confirm or enter the machine’s increment before offering loggable pins. Present the default as a suggestion.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   During a gym check, an incomplete or invalid range is ignored. The old range remains saved, “Looks right” can stay enabled, and the picker can offer weights from the old rack.  
   **Exact fix:** Clear both the saved and remembered range when the fields become incomplete or invalid; disable confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108)  
   A check is marked locally before its IndexedDB submission is registered. If another context finishes in that interval, Finish can save the workout without the checked set. This timing risk is inferred from the code; it was not reproduced on a phone.  
   **Exact fix:** Register the submitted payload durably under the same cross-context session lock as Finish, after checking that the workout is active. Keep the row visibly pending until registration succeeds and report if Finish wins the race.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains its values but presents an ordinary unchecked row. The user may think the earlier check saved it, though it is absent from history unless retried. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after it commits or is explicitly cancelled.

6. **MINOR — STILL OPEN: A valid custom dumbbell weight can be shown as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The app saves that value but displays **3.1 lb**.  
   **Exact fix:** Display exact user-entered and generated rack weights without rounding them to one decimal; reserve rounded formatting for values explicitly identified as approximate.

7. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, while the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it as the best normal work set.

8. **MINOR — STILL OPEN: Cross-unit “same weight” comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is 0.01 in the first load’s unit. For example, 100.01 lb and 45.37 kg can compare as the same in one order but not the other, affecting rep records or progression decisions.  
   **Exact fix:** Convert both loads to a fixed unit before applying one fixed tolerance, and test both argument orders.

The traced constructors snapshot the unit, bar or machine base, plates, side count, collars and stack add-ons into saved loads. Plate inventory records enabled **sizes**, not quantities, so it cannot establish whether enough plates are physically present; the spec defines size toggles, so I have not classified that limitation as a defect.

This was a read-only source review. I did not edit files, run tests or reproduce the timing cases on a device. The required status command could not write its log because the environment is read-only.