I found **10 issues in completed features** that were reported earlier and remain present in the current source. All are marked **STILL OPEN**. The two timing issues are source-traced; I did not reproduce them across app contexts or with an iOS process kill.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its journal registration completes. If another context finishes the workout in that interval, Finish can miss the submission and save the workout without the set.  
   **Fix:** Register each submission under the same cross-context session lock as Finish and check that the workout is active while holding it. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted. Provide coordination when Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:98](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:98), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery retains its values but presents an ordinary unchecked row. The user may believe the earlier tap saved it; the set remains absent unless retried.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload, clearing the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Backup restore silently drops an unfinished run.**  
   [backup.ts:40](/Users/rabah/projects/anygym/src/db/backup.ts:40)  
   A backup taken during a run can contain its recorded route and progress, but both restore paths filter out the unfinished run. A user relying on that backup loses the recorded data without warning.  
   **Fix:** Restore the run safely paused with its recorded data intact. Until that is supported, prevent backup during an active run and explain why.

4. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after an update is applied but before takeover checks activity, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain stored.  
   **Fix:** Coordinate workout and run starts with update application across the takeover boundary, and retain the current page’s required assets until a safe reload. Test a start between update application and takeover.

5. **MAJOR — STILL OPEN: Different machines can share the wrong settings.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine; cable exercises can also inherit a shared answer. Two machines used for the same exercise can therefore share a starting resistance, side count, or stack increment when those differ, producing an incorrect logged load.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying an inherited setting.

6. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37)  
   The selector uses the gym default while the machine question starts closed. It can, for example, offer and save a 35 lb pin for a stack marked in 10 lb increments.  
   **Fix:** Ask the user to confirm or enter the machine’s increment before enabling pin selection, with the gym default presented as a suggestion.

7. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, so the prior range remains saved and “Looks right” can remain enabled. The workout picker can then offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when input becomes incomplete or invalid, and disable confirmation until a valid range is saved or dumbbells are removed.

8. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, while background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can lack its demo after signal is lost, contrary to SPEC §0’s offline-first requirement.  
   **Fix:** Download eligible demo frames for offline use after first load, expose whether the download is ready, and test an unseen Quick exercise outside the plan after disconnecting.

9. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The app can retain 3.125 lb per hand but display **3.1 lb**, presenting a different weight as exact.  
   **Fix:** Display accepted rack weights exactly, or restrict accepted rack precision to what the formatter can display. Mark rounded conversions as approximate.

10. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
    [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:335](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:335)  
    The coverage map is hidden from assistive technology and has no equivalent muscle list, so a VoiceOver user cannot review the coverage of exercises added so far.  
    **Fix:** Provide an accessible text equivalent from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

This was a read-only source review against the spec, completed PLAN items, and earlier reports. I did not run the app or tests, inject storage failures, or verify flows on a physical iPhone. I found no sufficiently substantiated small-iPhone clipping issue to report in this checkout.