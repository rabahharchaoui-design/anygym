I found **nine issues in completed features**. Each was reported earlier and is **STILL OPEN** in the source reviewed. The first two are source-traced cross-context races; I did not reproduce their timing on a device.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   There is an interval between marking a row submitted and registering it durably. If another context finishes during that interval, it can save the workout without the set; the delayed Log then encounters an ended workout.  
   **Fix:** Register each submission durably under the same session lock as Finish, verifying that the workout is active. Keep the check pending until registration succeeds, and refuse Finish while a registration is unresolved.

2. **MAJOR — STILL OPEN: Finish can accept a different set’s values as proof of saving.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish treats a submitted draft as resolved if any set or receipt has its ID, without comparing the values. If two contexts submit different weights or reps under that ID, one can allow Finish while the other input remains unsaved.  
   **Fix:** Compare the submitted payload against the saved set or receipt using the existing fingerprint and lineage rules. Keep mismatched or unproven payloads unresolved and retryable.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If iOS closes the app after a submission reaches the journal but before the set commits, recovery retains its values, but the row returns unchecked without explaining that the earlier Log needs retrying. The set remains absent from history unless retried.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit.

4. **MAJOR — STILL OPEN: Search discards the Quick builder’s selections.**  
   [QuickScreen.tsx:216](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:216), [QuickScreen.tsx:230](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:230)  
   After adding exercises and choosing a duration in the swipe builder, tapping “Search the list” opens a workout without transferring those choices. The user has to rebuild them.  
   **Fix:** Transfer the builder’s selected exercises, order, prescriptions, and chosen time budget into the workout before opening the search picker.

5. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   In the gym check, an incomplete range is ignored. “Looks right” can remain enabled because the previous range is still saved, so the weight picker can offer weights from the old rack.  
   **Fix:** Route an incomplete or invalid range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

6. **MAJOR — STILL OPEN: Machine settings identify the exercise rather than the physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Two stations used for the same exercise share settings even if their stack increments or starting resistances differ. An unanswered cable exercise can also inherit a shared cable answer. The picker can therefore offer a weight unavailable on the machine the user is using.  
   **Fix:** Give physical machines stable, gym-specific IDs, let the user select the machine, and associate its settings and saved loads with that ID. Ask for an unknown machine’s settings rather than treating another machine’s answer as confirmed.

7. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demos are excluded from precaching, and the background warmer covers the current plan and its permanent substitutions. An unseen Quick exercise outside that plan can have no demo in a basement, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make all eligible demo frames available offline after the first load, then test an unseen Quick exercise outside the current plan after disconnecting.

8. **MAJOR — STILL OPEN: A fastest-mile record can include an untimed leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:100](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:100)  
   On leaving auto-pause, the tracker can add distance whose time is unknown without recording a break for that leg. The record calculation can consequently award a fastest mile across it. An existing [counterexample test](/Users/rabah/projects/anygym/src/lib/run/__tests__/codex-tfa-untimed-resume-record.test.ts:10) describes the scenario.  
   **Fix:** Persist a boundary for the untimed leg and exclude efforts crossing it, including after saving and reloading the run.

9. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The displayed set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set and a 60 lb × 8 drop set can therefore read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

This was a read-only source review; I did not edit files, run tests, or reproduce the failure and offline scenarios on an iPhone. The earlier Up next read-error finding is omitted because the current source checks both read errors and suppresses suggestions.