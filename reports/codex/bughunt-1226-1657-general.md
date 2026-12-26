STATUS: HANDLED by Claude Dec 26 5:14 PM: nothing new. Every item is either fixed on the held branch integ-1226 (crash screen, edge swipe, 3.125 lb wording; Codex reads s4-run, where these wait for G's yes), a Codex job in test (unit rack, city history), or a product call FOR G on PLAN (machine stations, all demos offline, two contexts).

I found **10 user-facing issues** in completed features. All were reported earlier and are still present in this checkout. The cross-context saving race is source-traced but **not reproduced**.

1. **MAJOR — STILL OPEN: Crash recovery can discard a memory-only draft.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132)  
   If storage writes fail, an edit can remain only in memory. A later render error says “Your workout is saved” and offers Reload, which destroys that copy.  
   **Fix:** Check for memory-only or pending writes before reload. Explain that the edit is not yet saved and offer retry or copy/export; reload only after it is durable or the user explicitly discards it.

2. **MAJOR — STILL OPEN, not reproduced: Finish can miss a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A row can appear checked before its journal entry is registered. If another context finishes during that interval and cannot see the draft, the workout can finish without the set; the delayed Log then encounters an ended workout.  
   **Fix:** Register submissions under the same cross-context session coordination as Finish and check that the session is active while coordinated. Keep the row pending until registration succeeds; if Finish wins, preserve the values and explicitly report that the set was not accepted. Provide coordination when Web Locks is unavailable.

3. **MAJOR — STILL OPEN: Changing a gym’s unit replaces its confirmed dumbbell rack.**  
   [equipment.ts:93](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Switching between lb and kg replaces the saved rack with a preset. The picker can offer dumbbells the gym does not have, and switching back after the undo opportunity does not restore the original rack.  
   **Fix:** Preserve confirmed racks with their original units. Require confirmation of the actual rack before offering weights in the newly selected unit, and restore the earlier confirmed rack when switching back.

4. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise rather than physical station. Two machines for the same exercise can have different starting resistance or loaded sides; an unanswered cable station can also inherit a shared answer. The displayed or saved weight can therefore be wrong. Earlier reports say the product change awaits G’s decision.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Require confirmation before applying a legacy shared cable answer.

5. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan. After losing signal, an unvisited Quick exercise outside that plan can lack its form demo, contrary to SPEC §0’s offline requirement.  
   **Fix:** Download eligible Quick demo frames for offline use, show download readiness and retry, and test an unvisited exercise outside the plan after disconnecting. Earlier reports flag the download scope for an owner decision.

6. **MAJOR — STILL OPEN: A quick edge scroll can activate a control.**  
   [EdgeSwipe.tsx:71](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71)  
   The back-swipe strip treats a short gesture with little horizontal movement as a tap without checking vertical movement. A quick vertical scroll beginning at the left edge can click the control beneath the release point.  
   **Fix:** Classify a tap using movement on both axes; pass through only a stationary tap and never synthesize a click after vertical movement. Add a real touch test over an actionable control.

7. **MINOR — STILL OPEN: Scrolling is blocked at the left edge.**  
   [EdgeSwipe.module.css:8](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.module.css:8)  
   The 20 px back-swipe strip uses `touch-action: none`, so a vertical scroll started there cannot pan the page.  
   **Fix:** Allow vertical panning with `touch-action: pan-y` and coordinate pointer cancellation with horizontal back-swipe recognition. Verify with a real touch scroll.

8. **MINOR — STILL OPEN: Reduce Motion still slides screens during a back gesture.**  
   [EdgeSwipe.tsx:32](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:32)  
   The drag translates the screens regardless of the preference; Reduce Motion is checked only when the gesture settles. Users requesting reduced motion still see the screens move under their finger.  
   **Fix:** Check the live preference during the drag and use a nonmoving indication or crossfade while retaining the back gesture. Test that neither screen translates during a reduced-motion drag.

9. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but saved-set wording and Last time cells can show **3.1 lb**.  
   **Fix:** Use the exact rack-precision formatter for stored dumbbell weights in set, history and record displays; round only values identified as approximate.

10. **MINOR — STILL OPEN: Editing a gym’s city changes historical city facts.**  
    [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
    Past workouts are assigned the gym’s current city. Changing it can incorrectly produce or suppress a first-visit result on a later Finish screen.  
    **Fix:** Snapshot the city on the session at start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

This was a read-only source review. I consulted recent reports and searched the archive, but did not read every historical report, run the app or tests, inject storage failures, or verify the flows on an iPhone. No files were edited.