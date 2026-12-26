STATUS: HANDLED by Claude Dec 26 12:39 PM: all twelve were reported before. 1, 2, 5, 6: product calls FOR G on PLAN. 3: the saving review of 12:27 PM confirms the warning is present. 4: Codex job OBunitrack in test. 7: fixed and live Dec 24 (reloadSafe). 8, 9, 10: fixed on branch fix-gestures-1226 (held). 11: with the crash screen builder on fix-crash-reload. 12: Codex job OBcityhistory waits for Grok's review.

The review found **12 issues that remain open in this checkout**, all reported previously. The two cross-context saving races and the update race are source-traced, not reproduced; one conflict scenario has an additional reachability uncertainty noted below.

1. **MAJOR — STILL OPEN: Finish can miss a set checked in another app context.**  
   [useLogRow.ts](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   If another tab finishes after a check is marked but before its IndexedDB journal entry is registered, Finish can save without that set. The delayed Log then encounters an ended workout.  
   **Fix:** Register submissions under the same cross-context session lock as Finish and check that the session is active while holding it. Keep the row pending until registration succeeds; if Finish wins, preserve the values and explicitly report that the Log was not accepted. Provide coordination when Web Locks is unavailable.

2. **MAJOR — STILL OPEN, uncertain: A conflicting submission may be omitted at Finish.**  
   [rowLog.ts](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Recovery skips a journal entry when its ID is already committed, and Finish also accepts that journal entry by ID. If two contexts submitted different values under that ID and the second input survives only in the journal, Finish can remove it without saving it. I could not establish that this journal-only state is reachable in normal use.  
   **Fix:** Compare the journaled payload with the committed receipt using the existing fingerprint and lineage rules. Treat a mismatch as unresolved, show its values, and require saving or explicitly discarding them. Add a fault-injection test for the journal-only case.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:98), [setTable.ts](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app is killed after the submission reaches the journal but before the set commits, recovery keeps the values but displays an ordinary unchecked row. The user receives no indication that the earlier check needs retrying.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit or explicit cancellation.

4. **MAJOR — STILL OPEN: Changing gym units replaces a confirmed dumbbell rack with a preset.**  
   [equipment.ts](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Changing lb to kg or back replaces the gym’s saved rack with the new unit’s preset. The picker can then offer dumbbells that are not at the gym, and switching back does not restore the original rack after the undo opportunity has passed.  
   **Fix:** Preserve the confirmed rack with its original unit. On switching units, require the user to confirm the actual rack before treating new-unit options as available; restore the prior confirmed rack when switching back.

5. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations used for the same exercise can have different starting resistance or side counts; an unanswered cable station can also inherit a shared answer without confirmation. The displayed or saved load can consequently be wrong. Earlier reports identify the product change as awaiting G’s decision.  
   **Fix:** Give physical machines stable gym-specific IDs, let the user select the station, and associate its settings and saved loads with that ID. Require confirmation before using an inherited cable setting.

6. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache; background warming covers the current plan and its substitutions. After losing signal, a Quick exercise outside that plan may have no form demo, contrary to SPEC §0.  
   **Fix:** Download eligible Quick demo frames for offline use, show download readiness and retry, and test an unvisited exercise outside the plan after disconnecting.

7. **MAJOR — STILL OPEN: Update takeover can block a workout screen.**  
   [pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   A workout can start after an update is applied but before takeover checks activity. The new service worker may remove old cached files while the page defers reloading; a later lazy-loaded screen can fail to open during the workout.  
   **Fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover already happened, provide a safe reload after pending writes are durable, with activity state restored. Test a start between application and takeover.

8. **MAJOR — STILL OPEN: A quick edge scroll can activate a control.**  
   [EdgeSwipe.tsx](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71)  
   The back-swipe strip classifies a gesture as a tap using horizontal movement and duration only. A quick vertical scroll beginning at the left edge can synthesize a click on the control beneath the release point.  
   **Fix:** Classify taps using movement on both axes; pass through only a stationary tap and never synthesize a click after vertical movement. Add a real touch test over an actionable control.

9. **MINOR — STILL OPEN: Scrolling is blocked at the left edge.**  
   [EdgeSwipe.module.css](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.module.css:8)  
   The 20 px back-swipe strip uses `touch-action: none`, so a vertical scroll started there cannot pan the page.  
   **Fix:** Allow vertical panning with `touch-action: pan-y` and coordinate pointer cancellation with horizontal back-swipe recognition. Verify with a real touch scroll.

10. **MINOR — STILL OPEN: Reduce Motion still slides screens during a back gesture.**  
    [EdgeSwipe.tsx](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:32)  
    The drag applies translations regardless of the preference; Reduce Motion is checked only when the gesture settles. Users who request reduced motion still see both screens move under their finger.  
    **Fix:** Check the live preference during the drag and use a nonmoving indication or crossfade while retaining the back gesture. Test that neither screen translates during a reduced-motion drag.

11. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
    [setWords.ts](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
    A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but saved-set wording and Last time cells can show **3.1 lb**.  
    **Fix:** Use the exact rack-precision formatter for stored dumbbell weights in set, history and record displays; round only values identified as approximate.

12. **MINOR — STILL OPEN: Editing a gym’s city changes historical city facts.**  
    [finishEarned.ts](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
    The finish calculation assigns past sessions the gym’s current city. Editing the city can make a later finish incorrectly show or suppress a first-visit result.  
    **Fix:** Snapshot the city on the session at start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

This was a read-only source review of completed features at `22115610`. I did not run the app or tests, inject storage failures, or verify layouts on a physical iPhone. No files were edited.