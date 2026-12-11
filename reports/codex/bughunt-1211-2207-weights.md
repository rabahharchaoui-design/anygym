I found four issues in completed functionality. All were reported earlier and are **still open** in the current source.

1. **MAJOR — STILL OPEN: Machine settings do not identify the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise, not by the station being used. Two cable stations for the same exercise can have different stack increments; two plate-loaded machines can have different starting resistance or side counts. The app can offer or save a weight that does not describe the machine the user lifted on. An unanswered cable exercise can also inherit a shared cable setting.  
   **Exact fix:** Assign stable, gym-specific IDs to physical machines, let the user select the machine, and associate its settings and saved loads with that ID. Ask for unknown settings instead of treating another station’s answer as confirmed.

2. **MAJOR — STILL OPEN: Clearing the dumbbell range during a gym check retains the old rack.**  
   [GymCheck.tsx:34](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:34), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   An incomplete or cleared range is ignored, leaving the previous range saved. “Looks right” can remain enabled, and the workout picker can offer weights from the old rack.  
   **Exact fix:** Clear both the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

3. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [drafts.ts:144](/Users/rabah/projects/anygym/src/lib/drafts.ts:144), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   A check marks the draft submitted before its IndexedDB registration completes. If another context finishes the workout in that interval, Finish can miss the submission, leaving the checked set out of the saved workout. This is a source-traced concurrency risk; I did not reproduce its timing on an iPhone.  
   **Exact fix:** Register each submission durably under the same session lock as Finish, verify that the workout is active, and refuse Finish while a registered submission is unresolved. Preserve the registration state for Finish Undo.

4. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The set count includes drop sets, but the best-set selector excludes them when a normal work set exists. For example, 50 lb × 8 as a work set and 60 lb × 8 as a drop set can read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

The traced load constructors retain units, bar or machine base, plates, side count, collars and stack add-ons in saved loads. Plate inventory tracks enabled sizes rather than quantities, so the solver cannot establish whether enough plates are physically present; the specification calls for size toggles, so I have not classified that limitation as a defect.

The earlier report that Finish accepts a different draft payload solely because its ID matches has since been addressed in the current draft check, so I have not repeated it. This was a read-only source review; I did not run tests or change files.