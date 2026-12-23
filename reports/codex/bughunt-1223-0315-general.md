STATUS: HANDLED by Claude Dec 23: all twelve are known, already tracked in reports/codex/open-bugs-1201.md (none new). Item 3 (a restore drops an unfinished run) is fixed on branch build-tf1-d10-d12 (owner decision 12), shipping with the Dec 23 batch; the others stay in the TF1 queue.
I found **12 issues in completed functionality** that were reported previously and remain open in the current source. The two timing races are source-traced; I did not reproduce them. Findings are ordered by severity.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   The row appears checked before its journal entry is registered. If another context finishes the workout in that interval, Finish can miss the submission. This is a timing risk, not a reproduced failure.  
   **Fix:** Register submissions under the same cross-context session lock as Finish, checking that the workout is still active. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the set was not accepted. Provide equivalent coordination where Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log has no visible unsaved warning on return.**  
   [useExerciseRows.ts](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after the submission is journaled but before the set commits, recovery retains the values but displays an ordinary unchecked row. The user can believe the earlier tap saved it; the set remains absent unless retried.  
   **Fix:** Carry the recovered submission status into the displayed row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Restoring a backup silently drops an unfinished run.**  
   [backup.ts](/Users/rabah/projects/anygym/src/db/backup.ts:41)  
   A backup made during a run can contain its recorded progress, but restore filters out the unfinished run without warning. A user relying on that backup loses the captured route and progress.  
   **Fix:** Preserve unfinished runs and restore them safely paused, or prevent backup during an active run and explain why until paused restoration is supported.

4. **MAJOR — STILL OPEN: An update takeover can interrupt an active workout.**  
   [pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after the update is applied but before takeover checks activity, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen can fail. This race is source-traced and was not reproduced.  
   **Fix:** Coordinate workout and run starts with update application across the takeover boundary, and retain the old version’s required assets until the active session can safely reload. Test a start between application and takeover.

5. **MAJOR — STILL OPEN: Different physical machines can share the wrong settings.**  
   [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:57), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise rather than physical machine, and cable exercises can inherit a shared answer. Two machines used for the same exercise can therefore share a starting resistance, side count or stack increment even when they differ, producing an incorrect logged load.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying an inherited setting.

6. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37)  
   The picker uses the gym default while its machine question starts closed. On a stack marked in 10 lb increments, it can offer and save a 35 lb pin that does not exist.  
   **Fix:** Require the user to confirm or enter the machine’s increment before enabling pin selection, presenting the gym default as a suggestion.

7. **MAJOR — STILL OPEN: Clearing a rack during a gym check can retain old dumbbell weights.**  
   [useEquipmentEdit.ts](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, leaving the previous range saved and allowing “Looks right” to remain enabled. The workout picker can then offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when input becomes incomplete or invalid, and disable confirmation until a valid range is saved or dumbbells are removed.

8. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can lack its demo after the phone loses signal, contrary to SPEC §0.  
   **Fix:** Download all eligible demo frames for offline use after first load, with a clear readiness state. Verify an unseen Quick exercise outside the plan after disconnecting.

9. **MINOR — STILL OPEN: A valid dumbbell weight can display as a different weight.**  
   [format.ts](/Users/rabah/projects/anygym/src/lib/load/format.ts:15), [dumbbells.ts](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23)  
   A valid rack from 2.5 to 3.75 lb in 0.625 lb steps includes a 3.125 lb dumbbell. The app retains 3.125 lb per hand but displays **3.1 lb**.  
   **Fix:** Display accepted rack weights exactly, or restrict accepted precision to what the app can display. Round only values identified as approximate.

10. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
    [ExerciseList.tsx](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:25), [records.ts](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
    The set count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
    **Fix:** Select the best from the same non-warm-up sets included in the count, or label it explicitly as the best normal work set.

11. **MINOR — STILL OPEN: Cross-unit same-weight comparisons depend on argument order.**  
    [compare.ts](/Users/rabah/projects/anygym/src/lib/load/compare.ts:30)  
    The tolerance is 0.01 in the first load’s unit. Consequently, the same two cross-unit loads can compare as equal in one order and different in the other, affecting record or progression decisions.  
    **Fix:** Convert both values to one fixed unit before applying a fixed tolerance, and test both argument orders.

12. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
    [TimeMeter.tsx](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:330)  
    The coverage map is hidden from assistive technology and has no equivalent muscle list, so a VoiceOver user cannot review the coverage of exercises added so far.  
    **Fix:** Provide an accessible text equivalent from the same confirmed coverage data, update it after Add and Undo, and say when coverage is unknown.

This was a read-only source review. I did not run the app or tests, inject storage failures, or verify behavior on a physical iPhone. I did not find a sufficiently substantiated small-iPhone clipping issue to report.