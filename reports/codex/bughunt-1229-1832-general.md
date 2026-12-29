STATUS: HANDLED by Claude Dec 29: nothing new; item 1 is fixed on the held branch fix-ask-leftovers-2 (PLAN question 19), the rest are on the open list (reports/codex/open-bugs-1201.md); extra deck photos offline is an open product decision.

I found seven issues in completed functionality that still appear open in this checkout. All were reported previously. The three cross-context saving scenarios are **uncertain**: I traced the relevant code but did not reproduce them with storage failures.

1. **MAJOR — STILL OPEN: Finish can remove a set before its Undo window ends.**  
   [useFinishAsk.ts:50](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:50), [useFinish.ts:128](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:128)  
   If the user deletes a set and finishes within its five-second Undo window while other sets remain, Finish can proceed and remove the opportunity to undo. The earlier report records a reproduction; a fix exists on a held branch, but is not in this checkout.  
   **Fix:** Before finishing, identify deletions still within their Undo window and offer “Bring it back” or “Keep it deleted.” Preserve the Undo opportunity if the user returns to the workout.

2. **MAJOR — STILL OPEN: Machine settings can produce the wrong load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. Two machines used for the same exercise may have different starting resistance, plate arrangements or stack steps, so the displayed and saved load can be wrong. This conflicts with SPEC §0’s no-bad-data rule.  
   **Fix:** Assign each physical station a stable gym-specific ID, let the user select it, and associate settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN, uncertain: Finish in another app context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft, then waits for a paint before registering its journal entry. If the durable draft write fails and another app context finishes in that interval, Finish may see neither record; the delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. Under that coordination, check that the workout is active and durably register the submitted payload before accepting Log. Retain and identify unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200)  
   Two contexts submitting different values for the same draft use the draft ID as the journal key, so one entry can overwrite the other. If the other draft also failed to persist and its context closes before conflict recovery, its submitted values can be lost.  
   **Fix:** Give every submission a distinct operation ID and journal record, store the draft ID separately, and remove only the matching operation after commit or explicit discard.

5. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide a warning for memory-only values.**  
   [draftAutoRetry.ts:106](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106), [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)  
   If both stores refuse a draft and another context finishes the workout, retry settles the warning because the workout ended. If Finish is undone, the first context can still hold values only in memory without a warning; closing it could lose them.  
   **Fix:** Keep the warning and values until they are durably stored or explicitly discarded. Resume safe retry if the workout reopens.

6. **MAJOR — STILL OPEN: Unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:173](/Users/rabah/projects/anygym/vite.config.ts:173)  
   Extra deck moves load their photos only while a deck is open. A user who loses signal before visiting an extra card can see it without its form demo, contrary to SPEC §0’s offline requirement. The additional download scope remains an open product decision.  
   **Fix:** Download eligible extra deck frames for offline use, show download readiness, retry incomplete downloads, and test an unvisited card after disconnecting.

7. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Changing it can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

This was a targeted, read-only review of the spec, completed plan scope, current source and relevant earlier reports. I did not inspect every archived report or source file, run the app or tests, inject failures, or verify layouts on a physical iPhone. No files were edited.