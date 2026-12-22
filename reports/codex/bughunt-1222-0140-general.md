The review found **10 issues in completed features**, all previously reported and still present in the current source. The first two are timing scenarios traced through the code; I did not reproduce them with multiple app contexts or an iOS process kill.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   The Log tap marks the draft before its journal registration completes. If another context finishes in that interval, the workout can end without the submitted set.  
   **Fix:** Register the submission under the same cross-context session lock as Finish and check that the session is active while holding it. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the Log was not accepted. Provide coordination where Web Locks is unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:98](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:98), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery keeps its values but shows an ordinary unchecked row. The user may believe the earlier tap saved the set; it remains absent unless retried.  
   **Fix:** Carry recovered submission status into the row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Backup restore silently drops an unfinished run.**  
   [backup.ts:40](/Users/rabah/projects/anygym/src/db/backup.ts:40)  
   A backup taken during a run can include its recorded data, but restore filters out the unfinished run. Someone relying on that backup loses the route and progress without warning.  
   **Fix:** Preserve the run and restore it safely paused, or prevent backup during an active run and explain why until preservation is supported. An unfinished run must not resume actively.

4. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after an update is applied but before takeover checks activity, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain stored.  
   **Fix:** Coordinate workout and run starts with update application across the takeover boundary, and retain required old assets until a safe reload. Test a start between update application and takeover.

5. **MAJOR — STILL OPEN: Different machines can share the wrong settings.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58)  
   Settings are keyed by exercise rather than physical machine; cable exercises can also inherit a shared answer. Two machines used for the same exercise can therefore share a starting resistance, side count, or stack increment when those differ, producing an incorrect logged load.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Require confirmation before applying an inherited setting.

6. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37)  
   The selector uses the gym default while the machine question starts closed. For example, it can offer and save a 35 lb pin on a stack marked in 10 lb increments.  
   **Fix:** Ask the user to confirm or enter the machine’s increment before offering loggable pins, with the gym default presented as a suggestion.

7. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, so the prior range remains saved and “Looks right” can remain enabled. The workout picker can then offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when input becomes incomplete or invalid, and disable confirmation until a valid range is saved or dumbbells are removed.

8. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, while background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can therefore lack its demo after signal is lost, contrary to SPEC §0’s offline-first requirement.  
   **Fix:** Download eligible demo frames for offline use after first load, expose whether that download is ready, and test an unseen Quick exercise outside the plan after disconnecting.

9. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The app can save 3.125 lb per hand but display **3.1 lb**, presenting a different weight as exact.  
   **Fix:** Display accepted rack weights exactly, or restrict rack input to the precision the app can display. Round only values identified as approximate.

10. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
    [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28)  
    The coverage map has no equivalent muscle list for assistive technology, so a VoiceOver user cannot review the coverage of exercises added so far.  
    **Fix:** Provide an accessible text equivalent from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

This was a read-only source review against the spec, completed PLAN items, and prior Codex reports. I did not run the app or tests, inject storage failures, or verify the flows on a physical iPhone. I found no sufficiently substantiated small-iPhone clipping issue to report in the current checkout.