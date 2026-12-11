I found eight issues in completed features. All were reported earlier and remain **STILL OPEN** in the source reviewed. The first two are narrow multi-context races; I did not reproduce their timing on a device.

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   The check appears before its IndexedDB journal registration. If another context finishes in that interval, it can end the workout without the set; the delayed write then encounters an ended workout.  
   **Fix:** Admit and durably register each submission under the same cross-context session lock as Finish, checking that the session is active. Make Finish refuse unresolved registrations, and show the check as pending until registration succeeds.

2. **MAJOR — STILL OPEN: Finish can accept different values as proof a set was saved.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish considers a submitted draft resolved if any set or receipt has its ID, without comparing values. If two contexts submit different values under that ID, one receipt can allow Finish while the other input remains unsaved.  
   **Fix:** Compare the submitted payload fingerprint with the saved set or receipt using the existing conflict and lineage rules. Keep mismatched or unproven submissions unresolved and available for retry.

3. **MAJOR — STILL OPEN: Search loses the exercises picked in the Quick builder.**  
   [QuickScreen.tsx:213](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:213), [QuickScreen.tsx:228](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:228)  
   After adding exercises to the swipe deck, tapping “Search the list” starts or opens a workout without carrying over the picks or selected minutes. The lifter must rebuild the selection.  
   **Fix:** Pass the builder’s kept exercises, order, prescriptions and time budget into the workout before opening the search picker.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check retains the old rack.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   Clearing or invalidating a field sends an incomplete range that the handler ignores. “Looks right” can remain enabled with the old range saved, so the picker can offer weights the lifter just removed.  
   **Fix:** Route an incomplete range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

5. **MAJOR — STILL OPEN: Machine settings identify exercises rather than physical stations.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:55](/Users/rabah/projects/anygym/src/db/gyms.ts:55)  
   The same cable exercise at two stations shares a setting even when their stack increments differ. Exercise-keyed plate-machine settings likewise cannot distinguish machines with different starting resistances or side counts. The picker can offer and save a weight that does not describe the machine used.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the lifter select it, and associate its settings and saved loads with that ID.

6. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read failure.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation checks whether the profile and training reads are ready, but not whether they failed. A failed profile read can be treated as an empty profile, allowing suggestions that disregard “Go easy on” choices.  
   **Fix:** Generate suggestions only when both reads succeed. Otherwise suppress them and provide a retry for the failed read.

7. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission reaches the journal but before the set commits, recovery retains the values but presents them as an ordinary unchecked row. The lifter may believe the earlier check recorded the set. Finish separately detects unresolved submissions.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Clear the warning only after the preserved payload commits or is explicitly cancelled.

8. **MAJOR — STILL OPEN: An unseen Quick exercise can lack its demo offline.**  
   [vite.config.ts:163](/Users/rabah/projects/anygym/vite.config.ts:163), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from precaching, while background warming covers the current plan and permanent substitutions. A Quick exercise outside that plan may have no demo in a gym without signal, contrary to SPEC §0’s offline requirement.  
   **Fix:** Download all eligible demo frames for offline use after first load, indicate until the download completes, and test an unseen Quick exercise outside the current plan after disconnecting.

This was a read-only source review. I did not run tests, inject storage failures, or verify these flows on a physical iPhone. The required status script writes a log, so I did not run it under the read-only constraint.