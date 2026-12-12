I found six issues in completed features. All appeared in earlier reports and are **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A checked row is marked before its durable journal registration. If another context finishes during that interval, it can save the workout without the set; the delayed Log then encounters an ended workout. This is a source-traced race; I did not reproduce its timing on an iPhone.  
   **Fix:** Admit and durably register each submission under the same session lock as Finish, checking that the workout is active. Show the check as pending until registration succeeds, and refuse Finish while registered submissions remain unresolved.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise rather than physical station. Two machines used for the same exercise can have different increments, starting resistance or side counts, yet share settings. An unanswered cable exercise can also inherit a shared cable answer. The picker can offer a weight that does not match the machine in use.  
   **Fix:** Give physical machines stable, gym-specific IDs; let the user select the station; and associate its settings and saved loads with that ID. Ask for an unknown station’s settings instead of treating another station’s answer as confirmed.

3. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check retains the old rack.**  
   [GymCheck.tsx:27](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:27), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   An incomplete range is ignored, leaving the previous range saved. “Looks right” can remain enabled, and the picker can offer weights from the rack the user just removed.  
   **Fix:** Route a cleared or invalid range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

4. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission reaches the journal but before the set commits, recovery retains its values but presents an ordinary unchecked row. The lifter may believe the earlier check recorded the set. Finish separately checks for unresolved submissions.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Clear that status only after the preserved submission commits or is explicitly cancelled.

5. **MAJOR — STILL OPEN: An unseen exercise demo can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from precaching, and background warming covers the current plan and its permanent substitutions. An unseen Quick exercise outside that plan can have no demo in a gym without signal, contrary to SPEC §0.  
   **Fix:** Make eligible demo frames available offline after first load, indicate when the download is incomplete, and test an unseen Quick exercise outside the current plan after disconnecting.

6. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:38](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:38), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them whenever a normal work set exists. For example, a 50 lb × 8 work set and a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

The earlier Quick-builder search and fastest-mile findings are omitted because the current source contains changes addressing those paths. This was a read-only source review; I did not run tests, inject storage failures, or verify small-phone and iOS behavior on a physical device. No files were edited.