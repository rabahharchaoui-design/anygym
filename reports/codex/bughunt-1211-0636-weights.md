I found five previously reported issues that remain open in the current source. The first two can leave a submitted set out of the saved workout; the next two can make equipment choices disagree with the gym.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A set is marked submitted before its durable registration completes. If another tab finishes the workout in that interval, Finish can see no unresolved submission and save without it; the delayed Log then encounters an ended workout. This is a source-level race; I did not reproduce its timing on an iPhone.  
   **Fix:** Register each submission durably under the same session lock as Finish, checking that the workout is active. Under that lock, refuse Finish while a submission is unresolved and preserve its state for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept a different weight as proof of a saved submission.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish treats a submitted draft as resolved if any set or receipt has the same ID, without comparing values. If two contexts submit different values under that ID, a saved 53 lb set can be accepted as evidence for a pending 73 lb submission, leaving the latter unsaved.  
   **Fix:** Compare the submitted payload against the committed set or receipt using the existing fingerprint and lineage reconciliation rules. Keep a different or unproven payload unresolved and retryable.

3. **MAJOR — STILL OPEN: Machine settings do not identify the physical station.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:55](/Users/rabah/projects/anygym/src/db/gyms.ts:55)  
   Cable settings are keyed by exercise, rather than by the physical machine. If the user performs the same exercise on two stations with different stack increments, the picker can offer and save a pin value that is unavailable on the station in use. The same identity limitation matters for machine starting weights and side counts.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and attach its settings and saved loads to that ID.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check leaves the old rack saved.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   In the gym-switch equipment check, clearing a range field produces an incomplete range, which the handler ignores. “Looks right” can remain enabled because the old range is still saved, and the workout picker can offer weights from that old rack. The separate Settings equipment screen now handles this case.  
   **Fix:** Have the gym check call `clearRange` for an incomplete or cleared range, as Settings does, and keep confirmation disabled until a valid range is saved or dumbbells are turned off.

5. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed count includes drop sets, but the best-set selector excludes them whenever a normal work set exists. For example, a 50 lb × 8 work set and a 60 lb × 8 drop set can be described as “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

The traced load constructors retain the unit, bar or machine base, plate sides and stack add-ons in saved loads. Plate inventory records enabled sizes rather than quantities, so it cannot establish whether enough plates of a size are physically present; I have not classified that as a defect because the specified inventory uses size toggles.

This was a read-only source review. I did not edit files, run tests, or reproduce the concurrency cases on a phone. The required status script writes a log, so I did not run it under the read-only constraint.