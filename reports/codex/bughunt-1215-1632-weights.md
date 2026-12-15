I found five issues in completed functionality. Four were reported previously and remain open. The cross-context Finish issue is a source-traced race; I did not reproduce its timing on an iPhone.

1. **MAJOR — STILL OPEN: Machine settings are attached to exercises, not physical machines.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Two machines used for the same exercise can have different stack steps, starting resistance, or plate sides, but the app cannot distinguish them. An unanswered cable exercise can also inherit an old shared cable setting. The picker can consequently show a pin that the selected machine does not have, or calculate and save the wrong plate-machine total.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and save that ID with its settings and loads. Treat an inherited setting as unconfirmed until the user verifies it for that machine.

2. **MAJOR — Stack increment is assumed without the required first-use question.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   A new stack starts with the gym’s default increment and the question sheet closed. On a 10 lb stack, for example, the picker can offer 35 lb even though that pin does not exist; if selected and logged, the record says 35 lb. The user can change the step, but the spec calls for asking on first use.  
   **Exact fix:** Open the step question when this machine has no confirmed answer, and require confirmation or entry before offering loggable pins. Preserve the default as a suggested answer, not a confirmed setting.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check retains the old range.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   An incomplete or invalid range is ignored, leaving the previous rack saved. “Looks right” can remain enabled, and the workout picker can offer weights from that old rack.  
   **Exact fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

4. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   The check is marked locally before its IndexedDB registration. If another context finishes during that interval, Finish can miss the submission and save the workout without the checked set. This is a source-level concurrency risk, not a device reproduction.  
   **Exact fix:** Register submissions durably under the same session lock as Finish while checking that the workout is active. Under that lock, refuse Finish while a registered submission is unresolved, and preserve the registration for Finish Undo.

5. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed count includes drop sets, while the best-set selector excludes them if a normal work set exists. A 50 lb × 8 work set and a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

The load constructors snapshot the unit, bar or machine base, plates, collars, side count, and stack add-ons. Plate inventory tracks enabled sizes, not quantities; the app therefore cannot verify that enough plates are present. I have not classified that limitation as a bug because the spec defines inventory as size toggles.

This was a read-only source review. I did not run the app or tests, and I did not change files.