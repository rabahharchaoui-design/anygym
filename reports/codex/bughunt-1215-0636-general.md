I found **nine issues in completed features**, all reported previously and still present in the source reviewed. The concurrency and storage-failure cases are source-traced; I did not reproduce them on an iPhone or inject failures. I made no changes and ran no tests.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:116](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:116)  
   A Log tap marks the draft before its durable submission is registered. If another context finishes the workout in that interval, Finish can miss the submission and save without that set. This is a timing-dependent race.  
   **Fix:** Admit and durably register each submission under the same cross-context session lock as Finish, after checking that the workout is active. Keep the row pending until admission succeeds, and have Finish refuse unresolved submissions.

2. **MAJOR — STILL OPEN: Ending a run can discard activity while its save is pending.**  
   [runEngine.ts:321](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:321), [runEngine.ts:336](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:336)  
   End captures a run snapshot and waits for storage while Resume remains available. A resume during a slow write can be followed by the older snapshot replacing the live run when the write completes.  
   **Fix:** Set an `ending` state synchronously, and reject or disable Pause, Resume and repeated End actions until the write succeeds or fails. Test a delayed finish write with an attempted resume.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission reaches the journal but before the set commits, recovery retains the values but presents an ordinary unchecked row. The lifter may believe the earlier Log saved it, although it is absent from history.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit or explicit cancellation.

4. **MAJOR — STILL OPEN: A failed initial run save is silent.**  
   [runEngine.ts:307](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:307)  
   If the first save fails after its retry, the engine marks the run dirty but does not set the autosave warning. A runner can leave before a later retry reports failure, believing the run is stored.  
   **Fix:** Set `autosaveFailed` when the initial save fails, retain the retry, and test that the warning appears immediately.

5. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts between update application and the takeover check, the new worker can remove old cached files while the page postpones its reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Fix:** Coordinate workout start and update application so they cannot cross that boundary. If takeover has already happened, reload safely into the new version with durable workout state restored. Test that ordering.

6. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical machine.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise, so two stations used for the same exercise share answers even if their starting resistance, sides or increments differ. An unanswered cable station can also inherit an old shared answer. The picker can show and save a load that does not describe the machine used.  
   **Fix:** Give physical machines stable gym-specific IDs, let the user select the station, and associate settings and saved loads with that ID. Ask for unknown settings instead of treating another station’s answer as confirmed.

7. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   In the gym check, an incomplete range is ignored, so the old range remains saved and “Looks right” can remain enabled. The picker can then offer weights from the previous rack.  
   **Fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are turned off.

8. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can have no demo without a connection, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make eligible demo frames available offline after first load, and test an unseen Quick exercise outside the current plan after disconnecting.

9. **MINOR — STILL OPEN: Cross-unit “same weight” comparisons depend on argument order.**  
   [compare.ts:30](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
   The tolerance is `0.01` in the first load’s unit. For example, 100.01 lb and 45.37 kg can compare as the same in one order but not the other, affecting whether progression or a rep record treats them as the same resistance.  
   **Fix:** Convert both loads to one fixed unit before applying a fixed tolerance. Test both argument orders in record and progression comparisons.

I could not verify small-iPhone layout or VoiceOver behavior visually in this source-only pass. The previously reported VoiceOver hold-control issue now has an assistive activation path, and the reported Quick builder search loss has a preservation path, so I have not repeated them.