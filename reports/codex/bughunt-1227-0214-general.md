STATUS: HANDLED by Claude Dec 27 2:38 AM: nothing new (all ten reported before). The fixed ones wait on the held branch integ-1226 for G's yes; Codex reads s4-run, so it keeps finding them. The rest are Codex jobs in test or product calls FOR G on PLAN.

I found **10 issues still present in this checkout**, all reported previously. The cross-context saving race is a source-traced risk, not a reproduced failure. The other findings are based on the current implementation; I did not run the app or verify them on a physical iPhone.

1. **MAJOR — STILL OPEN: Crash recovery can erase an unsaved draft.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132)  
   When storage writes fail, an edit can remain only in memory. If a render error then occurs, the crash screen says the workout is saved and Reload destroys that remaining copy.  
   **Fix:** Check pending and memory-only changes before reload. If they are not durable, explain that they are unsaved and offer retry or a way to copy the values; reload only after saving or explicit discard.

2. **MAJOR — STILL OPEN, uncertain: Finish may miss a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   The row is marked before its IndexedDB journal entry is registered. If the draft mirror fails and another context finishes in that interval, Finish may miss the submitted set. This timing and failure case has **not been reproduced**.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the payload before acknowledging it. Preserve and report rejected values; provide coordination when Web Locks is unavailable. Add a failed-mirror race test.

3. **MAJOR — STILL OPEN: Changing gym units replaces a confirmed dumbbell rack.**  
   [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching between lb and kg replaces the saved rack with a preset. The picker can offer weights the gym does not have; switching back later does not restore the confirmed rack.  
   **Fix:** Retain confirmed racks with their original units. Require confirmation of the actual rack in the new unit, and restore the earlier confirmed rack when switching back.

4. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical machine. Two stations for the same exercise can have different starting resistance or loaded sides; an unanswered cable station can also inherit a shared answer. The displayed or saved load can be wrong. Earlier reports identify the product change as awaiting G’s decision.  
   **Fix:** Give physical stations stable gym-specific IDs, let the user select the station, and associate settings and logged loads with it. Require confirmation before applying a legacy shared cable answer.

5. **MAJOR — STILL OPEN: An unvisited Quick exercise can lack its demo offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan. After going offline, a Quick exercise outside that plan can have no form demo, contrary to SPEC §0.  
   **Fix:** Download the eligible Quick demo frames for offline use, expose readiness and retry, and test an unvisited exercise outside the plan after disconnecting. The download scope was previously flagged for an owner decision.

6. **MAJOR — STILL OPEN: An edge scroll can activate a control.**  
   [EdgeSwipe.tsx:71](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71)  
   The edge strip classifies a short gesture as a tap using horizontal movement and duration, without checking vertical movement. A quick vertical scroll starting at the edge can click the control beneath the release point.  
   **Fix:** Classify taps using movement on both axes. Pass through only a stationary tap, and add a real touch test over an actionable control.

7. **MINOR — STILL OPEN: Scrolling is blocked at the left edge.**  
   [EdgeSwipe.module.css:8](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.module.css:8)  
   The 20 px back-swipe strip uses `touch-action: none`, preventing a vertical pan that starts there. This reduces usable scrolling area on a small phone.  
   **Fix:** Allow vertical panning with `touch-action: pan-y`, coordinate pointer cancellation with horizontal swipe recognition, and verify with touch input.

8. **MINOR — STILL OPEN: Reduce Motion still moves screens during a back gesture.**  
   [EdgeSwipe.tsx:32](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:32)  
   The drag translates the screens regardless of the setting; reduced motion is checked only when the gesture settles.  
   **Fix:** Check the preference during the drag and use a nonmoving indication or crossfade while retaining the back action. Test that neither screen translates during a reduced-motion drag.

9. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but saved-set wording and Last time cells can show **3.1 lb**.  
   **Fix:** Use exact rack-precision formatting for stored dumbbell weights in set, history and record displays; reserve rounding for values identified as approximate.

10. **MINOR — STILL OPEN: Editing a gym’s city changes historical city facts.**  
    [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
    Past workouts are assigned the gym’s current city. Editing it can incorrectly produce or suppress a first-visit result on a later Finish screen.  
    **Fix:** Snapshot the city on the session at start or finish and use it for historical facts. Treat older sessions without a snapshot as unknown.

This was a read-only source review of completed features. I consulted prior reports and checked these findings against the current source; I did not run tests, inject storage failures, or visually verify small-phone layouts. No files were edited.