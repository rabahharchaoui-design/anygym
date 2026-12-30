STATUS: HANDLED by Claude Dec 30: nothing new; item 1 is fixed on the held branch fix-ask-leftovers-2 (PLAN question 19), the rest are on the open list (reports/codex/open-bugs-1201.md).

I found seven issues in completed functionality. All were reported earlier and **still appear open** in this checkout. The cross-context and update races are source-traced but not reproduced; their practical reachability is uncertain.

1. **MAJOR — STILL OPEN: Finish can end a set’s Undo window.**  
   [useFinishAsk.ts:50](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:50), [useFinish.ts:113](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:113), [workoutFinish.ts:138](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Delete one of multiple logged sets, then finish within the five-second Undo window. Finish can proceed, leaving no opportunity to restore that set. This conflicts with the Undo behavior in SPEC §13.1.  
   **Fix:** Before finishing, identify deletions whose Undo windows are still open and offer “Bring it back” or “Keep it deleted.” Preserve the Undo opportunity if the user returns to the workout.

2. **MAJOR — STILL OPEN: Machine settings can produce the wrong saved weight.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. Two machines for the same exercise can have different starting resistance, loaded sides, or stack increments, so the displayed and saved load may describe the wrong machine.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN, uncertain: Finish in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Journal registration waits until after a paint. If the durable draft write fails and another context finishes in that interval, Finish may see neither the draft nor its journal entry; the delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including when Web Locks is unavailable. Under that coordination, check that the workout is active and durably register the submitted payload before accepting Log. Keep and identify unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200)  
   Two contexts submitting different values for the same draft use the draft ID as the journal key. One entry can overwrite the other; if the other draft also failed to persist and its context closes before conflict recovery, those submitted values can be lost.  
   **Fix:** Assign each submission a distinct operation ID and journal record, storing the draft ID separately. Remove only the matching operation after commit or explicit discard.

5. **MAJOR — STILL OPEN, uncertain: An update can remove files needed by an active workout.**  
   [pwaUpdate.ts:67](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67), [pwaUpdate.ts:137](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   A workout can start between the idle check and service-worker takeover. The new worker can remove old cached assets while the old page defers reloading for the workout; a later lazy-loaded screen can then fail offline.  
   **Fix:** Coordinate workout and run admission with update activation, and retain the old version’s assets until its clients have transitioned. Add an offline takeover test that starts a workout during activation.

6. **MAJOR — STILL OPEN: Some unvisited Quick deck demos are unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:173](/Users/rabah/projects/anygym/vite.config.ts:173)  
   Extra deck moves fetch photos only while a deck is open, and exercise photos are excluded from the precache. A user who loses signal before visiting an extra card can see it without its form demo, contrary to SPEC §0’s offline requirement. The earlier report notes that the extra download scope is an open product decision.  
   **Fix:** Download eligible extra deck frames for offline use, show download readiness, retry incomplete downloads, and test an unvisited extra card after disconnecting.

7. **MINOR — STILL OPEN: Changing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts use the gym’s current city. Editing that city can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

This was a targeted read-only source review, not an exhaustive review of every source file or archived report. I did not run the app, fault-injection tests, or a physical iPhone check. The required status script could not write its log in the read-only environment. No files were edited.