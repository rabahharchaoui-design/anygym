I found **nine issues in completed features**. All were reported in earlier Codex reviews and remain **STILL OPEN** in the source. The timing and storage-failure cases are source-traced; I did not reproduce them on an iPhone or inject failures.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   A Log tap marks the draft before its IndexedDB journal registration. If another context finishes the workout in that interval, Finish can save without the set; the delayed Log then encounters an ended workout.  
   **Exact fix:** Admit submissions under the same cross-context session lock as Finish. While holding it, verify the session is active and durably register the payload. Keep the row visibly pending until registration succeeds; if Finish wins, retain the values and report that Log was not accepted.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains the values but presents an ordinary unchecked row. The user can mistake the earlier tap for a saved set. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after it commits or is explicitly cancelled.

3. **MAJOR — STILL OPEN: Ending a run leaves its controls usable while saving.**  
   [runEngine.ts:318](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:318), [runEngine.ts:337](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:337)  
   End captures a snapshot and stops GPS before awaiting the save, but the live screen and Resume remain available. During a slow save, a runner can resume what appears to be the active run; the earlier snapshot then replaces it when the save completes, omitting subsequent activity.  
   **Exact fix:** Set an `ending` state synchronously and disable Pause, Resume and End until the write succeeds or fails. On failure, restore the paused run and controls. Test with a held finish write and an attempted Resume.

4. **MAJOR — STILL OPEN: A failed initial run save has no immediate warning.**  
   [runEngine.ts:308](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:308)  
   If the first save and its retry fail, the engine marks the run dirty but does not set the autosave warning. Until a later save fails, the runner can leave believing the run has been stored when it exists only in memory.  
   **Exact fix:** Set `autosaveFailed` in the initial save’s failure handler, retain the retry behavior, and test that the warning appears immediately.

5. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after update application but before the takeover activity check, the new worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already happened, offer a safe reload that restores durable activity state. Add an integration test for that ordering.

6. **MAJOR — STILL OPEN: Machine settings can belong to a different physical station.**  
   [exerciseLoad.ts:57](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:57), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise rather than physical machine, and an unanswered cable exercise can inherit a shared cable answer. Stations with different starting resistance, side counts or stack steps can therefore produce an incorrect picker or saved total.  
   **Exact fix:** Give physical machines stable, gym-specific IDs; let the user select the station; and associate its settings and saved loads with that ID. Treat inherited answers as unconfirmed until verified.

7. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The selector uses the gym default with the question closed. On a 10 lb stack, it can offer and save a 35 lb pin that does not exist. SPEC §5.3 calls for asking about the increment on first use.  
   **Exact fix:** Ask the user to confirm or enter the machine’s increment before offering loggable pins, presenting the default as a suggestion.

8. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   An incomplete or invalid range is ignored, so the old range remains saved and “Looks right” can remain enabled. The picker can subsequently offer weights from the old rack.  
   **Exact fix:** Route incomplete or invalid input through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

9. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the app precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can have no demo in a basement, contrary to SPEC §0’s offline requirement.  
   **Exact fix:** Make eligible demo frames available offline after first load, with a clear readiness state if downloading takes time. Test an unseen Quick exercise outside the current plan after disconnecting.

This was a read-only source review; no files were edited. I did not run the test suite or perform visual, VoiceOver, or physical-device testing, so this is not a complete verification of small-iPhone and accessibility behavior.