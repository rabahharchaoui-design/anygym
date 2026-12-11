I found five issues in built functionality that remain open. The two saving races are based on source inspection; I did not reproduce their timing on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A set is marked submitted locally before its durable journal registration. If another app context finishes the workout in that interval, Finish can save without the checked set; the delayed Log then finds an ended workout.  
   **Fix:** Register each submission durably under the same session lock as Finish, checking that the workout is active. Under that lock, refuse Finish while a submission is unresolved and preserve submission state for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept a different weight as proof that a set was saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish treats a submitted draft as resolved if a set or receipt with its ID exists, without comparing the payload. If two contexts submit different values under that ID, a saved 53 lb set can be treated as proof that a pending 73 lb submission saved.  
   **Fix:** Compare the submitted payload fingerprint against the committed set or receipt, applying the existing conflict and lineage rules. Keep a different or unknown payload unresolved and retryable.

3. **MAJOR — STILL OPEN: Machine settings identify exercises rather than physical machines.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62)  
   The same exercise at two cable stations shares one settings key. If their stack increments differ, the picker can offer and save a pin weight unavailable on the station the user is using. Plate-machine starting resistance and side settings have the same identity limitation when a gym has multiple machines for the same exercise.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check retains the old rack.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   Clearing a field or making the range invalid sends `undefined`, which the shared handler ignores. The gym check can still accept the old saved range, and the workout picker can offer weights from that old rack. Settings has a separate clearing path; the gym check does not use it.  
   **Fix:** Clear the saved and remembered range when the gym-check fields become incomplete or invalid. Keep “Looks right” disabled until a valid range is saved or dumbbells are removed.

5. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Fix:** Choose the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

In the paths reviewed, saved load constructors retain the unit, bar or machine base, plates, side count and stack add-on. Plate inventory records enabled sizes, not quantities, so the solver cannot verify that enough plates of a size are physically present; I have not classified that as a bug because the specified inventory is a size toggle.

This was a read-only source review. I did not edit files or run tests.