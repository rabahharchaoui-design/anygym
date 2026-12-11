The most consequential open issues are in set saving and equipment identity: a set can be omitted or accepted with different values in cross-context races, and machine or dumbbell settings can offer weights that do not match the equipment. All findings below were reported earlier and remain **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   The check appears before the submission is durably journaled. If another context finishes during that interval, it can save the workout without the set; the delayed submission then encounters an ended workout. This is a source-level race; I did not reproduce its timing on a device.  
   **Exact fix:** Admit and durably register submissions under the same cross-context session lock as Finish, verify the session is active, and make Finish refuse unresolved registrations. Show the check as pending until admission succeeds.

2. **MAJOR — STILL OPEN: Finish can accept the wrong weight as proof of a saved submission.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish treats a submitted draft as resolved when a set or receipt has the same ID, without comparing its values. If two contexts submit different weights under that ID, the receipt for one can allow Finish while the other remains unsaved. This also depends on overlapping contexts.  
   **Exact fix:** Compare the submitted payload fingerprint with the saved set or receipt using the existing conflict and lineage rules. Keep mismatched or unproven submissions unresolved and available for retry.

3. **MAJOR — STILL OPEN: Machine settings identify exercises instead of physical stations.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:55](/Users/rabah/projects/anygym/src/db/gyms.ts:55)  
   The same cable exercise at two stations shares one setting, even if their stack increments differ. Likewise, exercise-keyed plate-machine settings cannot distinguish machines with different starting resistances or side counts. The picker can offer and save a value that does not describe the station used.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check retains the old rack.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   Clearing or invalidating a field sends an incomplete range that the handler ignores. “Looks right” can remain enabled because the old range is still saved, and the workout picker can offer weights the lifter just removed.  
   **Exact fix:** Route a cleared or incomplete range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

5. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains the values but presents them as an ordinary unchecked row. The lifter may believe the earlier check recorded the set. Finish separately checks for unresolved submissions.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Clear it only after the preserved payload commits or is explicitly cancelled.

6. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read failure.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation checks whether profile and training reads are ready, but not whether they failed. A failed profile read can be treated as an empty profile, allowing suggestions that disregard the lifter’s “Go easy on” choices.  
   **Exact fix:** Generate suggestions only when both reads succeed; otherwise suppress them and offer a retry for the failed read.

7. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them whenever a normal work set exists. A 50 lb × 8 work set and a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Exact fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

In the load constructors traced, records retain the unit, bar or machine base, plate sides, collar weight and stack add-ons. Plate inventory tracks enabled sizes, not quantities; I have not classified that limitation as a bug because the specification calls for size toggles.

This was a read-only source review. I did not edit files, run tests, inject storage failures, or reproduce the timing cases on an iPhone. The required status script writes a log, so I did not run it under the read-only constraint.