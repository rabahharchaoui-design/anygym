The review found **five still-open issues** in built functionality. The first three can leave the saved workout with a missing or incorrect weight; the fourth can offer weights that do not match the equipment.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A checked set is marked locally before its durable journal registration. If another context finishes the workout in that interval, Finish can save without the set; the delayed Log then encounters an ended workout. This is a source-level race, not a phone reproduction.  
   **Fix:** Register each submission durably under the same session lock as Finish, checking that the workout is active. Under that lock, Finish must refuse unresolved submissions and preserve their state for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept a different weight as proof that a submission saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish considers a submitted draft resolved if *any* set or receipt has its ID. If two contexts submit different values under that ID, a saved 53 lb set can be accepted as proof that a pending 73 lb submission saved.  
   **Fix:** Compare the submitted payload’s fingerprint with the committed set or receipt, using the reconciliation rules for conflicts and lineage. Keep a different or unknown payload unresolved and retryable.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range leaves the old range saved.**  
   [useEquipmentEdit.ts:32](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:32)  
   Clearing a field or making the range invalid emits `undefined`, which this handler ignores. The workout picker can continue offering the old rack’s weights after the user has removed or started changing them.  
   **Fix:** Save `null` when the range is cleared or invalid, clear the remembered range as well, and keep the picker unavailable until a valid range is saved.

4. **MAJOR — STILL OPEN: Cable settings do not identify the physical station.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:55](/Users/rabah/projects/anygym/src/db/gyms.ts:55)  
   The earlier report said all cable exercises shared one ID. That specific mapping has changed: the code now keys settings **by exercise**. The underlying issue remains when the same exercise is performed on two stations with different increments: both use the same exercise key, so the picker can offer and save a pin value unavailable on the station being used.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID.

5. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The set count includes drop sets, but the best-set selector excludes them whenever a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

The traced load constructors retain the unit, bar or machine base, plate sides and stack add-ons in saved loads. Plate inventory tracks enabled sizes rather than quantities, so it cannot establish whether enough plates of a size are present; I have not classified that as a defect because the specified inventory uses size toggles.

This was a read-only source review. I did not run tests or reproduce the concurrency cases on an iPhone. The required status script could not write its log under the read-only filesystem policy.