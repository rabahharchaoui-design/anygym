The source review found **10 issues in completed functionality**, all reported previously and **still open** in the current code. The first and fourth findings are race conditions traced through the source; I did not reproduce them during this review.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its journal write is registered. If another context finishes the workout in that interval, Finish can complete without the submitted set.  
   **Exact fix:** Register each submission under the same cross-context session lock as Finish, check that the session is still active under that lock, and keep the row visibly pending until registration succeeds. If Finish wins, retain the entered values and tell the user the Log was not accepted. Provide coordination for browsers without Web Locks.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission is journaled but before its set commits, recovery retains the values but presents an ordinary unchecked row. The user may believe the earlier tap saved it, while it remains absent from history unless retried.  
   **Exact fix:** Carry recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Restoring a backup silently drops an unfinished run.**  
   [backup.ts:40](/Users/rabah/projects/anygym/src/db/backup.ts:40)  
   A backup made during a run can contain its recorded data, but restore filters out the unfinished run without warning. The user loses the recorded route and progress when relying on that backup.  
   **Exact fix:** Preserve unfinished runs and restore them safely paused, or prevent backup during an active run and explain why until that is supported. PLAN 4.4b requires that such a run not resume as active.

4. **MAJOR — STILL OPEN: An update takeover can interrupt a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after an update is applied but before takeover checks activity, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, potentially including Finish, can fail to load.  
   **Exact fix:** Coordinate workout and run starts with update application across the takeover boundary, and retain the old version’s required assets until the session can safely reload. Test a start between update application and takeover.

5. **MAJOR — STILL OPEN: Different physical machines can share the wrong settings.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58)  
   Settings are keyed by exercise rather than by physical machine; cable exercises can also inherit a shared answer. Two machines used for the same exercise can therefore share a starting resistance, side count, or stack increment even when they differ, leading to an incorrect logged load.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Require confirmation before applying an inherited setting.

6. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The picker uses the gym default while its machine question starts closed. On a stack marked in 10 lb increments, it can offer and save a 35 lb pin that does not exist.  
   **Exact fix:** Ask the user to confirm or enter the machine’s increment before offering loggable pins, presenting the gym default as a suggestion.

7. **MAJOR — STILL OPEN: Clearing a rack during a gym check can retain old dumbbell weights.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, leaving the previous range saved and allowing “Looks right” to remain enabled. The workout picker can then offer weights from the old rack.  
   **Exact fix:** Clear the saved and remembered range when input becomes incomplete or invalid, and disable confirmation until a valid range is saved or dumbbells are removed.

8. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can lack its demo after the phone loses signal, contrary to SPEC §0.  
   **Exact fix:** Download all eligible demo frames for offline use after first load, with a clear readiness state. Verify an unseen Quick exercise outside the plan after disconnecting.

9. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The app saves 3.125 lb per hand but displays **3.1 lb**, conflicting with SPEC §0’s no-bad-data rule.  
   **Exact fix:** Display accepted rack weights exactly, or restrict rack input to precision the app can display. Round only values identified as approximate.

10. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
    [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:335](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:335)  
    The coverage map is hidden from assistive technology and has no equivalent muscle list, so a VoiceOver user cannot review the coverage of exercises added so far.  
    **Exact fix:** Provide an accessible text equivalent derived from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

This was a read-only source review. I did not run the app or tests, inject storage failures, or verify behavior on a physical iPhone. I found no sufficiently substantiated small-iPhone clipping issue to report.