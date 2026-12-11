I found five issues in completed functionality that remain open. The two Finish issues are source-level concurrency findings; I did not reproduce their timing on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A set is marked submitted before its durable journal registration. If another app context finishes the workout in that interval, Finish can save without the checked set; the delayed write then encounters an ended workout.  
   **Exact fix:** Register submissions durably under the same session lock as Finish, verifying that the workout is active. Refuse Finish while a registered submission is unresolved, and preserve submission state for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can treat a different weight as proof that a set saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish considers a submitted draft resolved when a set or receipt has the same ID, without comparing its contents. If two contexts submit different values under that ID, a saved 53 lb set can be accepted as evidence for a pending 73 lb submission. The latter can be left out of the finished workout.  
   **Exact fix:** Compare the submitted payload with the committed set or receipt using the existing fingerprint and lineage rules. Keep a different or unproven payload unresolved and retryable.

3. **MAJOR — STILL OPEN: Machine settings identify the exercise, not the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   The same cable exercise at two stations shares a settings key, even if their stack increments differ. The picker can offer and save a pin weight unavailable on the station in use. Likewise, two plate-loaded machines for the same exercise can have different starting resistances or side counts but share settings. Cable exercises without their own answer also inherit the shared cable answer.  
   **Exact fix:** Give physical machines stable gym-specific IDs, let the user select the machine, and associate its settings and saved loads with that ID. Ask for an unknown machine’s settings instead of treating another machine’s answer as confirmed.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check leaves the old rack saved.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   Clearing a range field produces an incomplete value that the handler ignores. “Looks right” can remain enabled because the old range is still saved, so the workout picker can offer weights from the old rack.  
   **Exact fix:** Clear both the saved and remembered range when the gym-check fields are incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

5. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set and a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

The load constructors I traced retain the unit, bar or machine base, plates, side count, and stack add-on in the saved load. Plate inventory records enabled sizes rather than quantities, so the solver cannot verify that enough plates of a size exist; I have not classified that as a bug because the specified inventory uses size toggles.

This was a read-only source review; I did not edit files or run tests. The required status script attempted to write a log, but the read-only environment denied that write.