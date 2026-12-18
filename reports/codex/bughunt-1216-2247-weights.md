I found six weight-related issues in completed features. All were reported previously and are **still open** in the current source.

1. **MAJOR — STILL OPEN: Machine settings do not identify the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than the machine used. Two machines for the same exercise can have different starting resistance, plate sides, or stack increments; an unanswered cable exercise can also inherit a shared cable setting. The picker can therefore calculate and save a total for the wrong machine.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and attach its settings and saved loads to that ID. Treat inherited settings as unconfirmed until verified for that machine.

2. **MAJOR — STILL OPEN: The stack increment is assumed on first use.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The picker uses the gym’s default increment without opening the first-use question required by the spec. On a 10 lb stack, it can offer and save a 35 lb pin that does not exist on that machine.  
   **Fix:** Ask for and require confirmation of the machine’s increment before offering loggable pins. Show the gym default as a suggested answer, not a confirmed setting.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range leaves the old rack available.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Clearing or invalidating a range field sends an empty value that the save handler ignores. The old range remains saved and “Looks right” can remain enabled, so the workout picker can offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   The check is marked locally before its IndexedDB submission is registered. If another app context finishes the workout in that interval, Finish can miss the submission and save the workout without the checked lift. This is a source-traced concurrency risk; I did not reproduce the timing on a phone.  
   **Fix:** Durably register each submission under the same session lock as Finish, while verifying that the workout is active. Under that lock, refuse Finish while a registered submission is unresolved, and preserve registration state for Finish Undo.

5. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed count includes drop sets, while the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

6. **MINOR — STILL OPEN: A valid custom dumbbell weight can be displayed incorrectly.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   The app accepts a rack from 2.5 to 3.75 lb in 0.625 lb steps. Its 3.125 lb dumbbell is displayed as **3.1 lb**, although the saved load retains 3.125 lb per hand.  
   **Fix:** Display exact user-entered rack weights without rounding them to one decimal. Reserve rounded formatting for conversions explicitly labelled approximate.

The traced load constructors preserve the unit, bar or machine base, plates, side count, collars, and stack add-ons. Plate inventory records enabled sizes rather than quantities, so it cannot establish whether enough plates are physically present; I have not classified that as a bug because the spec calls for size toggles.

This was a read-only source review. I did not edit files, run tests, or test on a physical iPhone.