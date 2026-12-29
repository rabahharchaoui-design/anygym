STATUS: HANDLED by Claude Dec 29: nothing new; item 1 (Finish inside a set's Undo window) is fixed on the held branch fix-ask-leftovers-2 and is PLAN question 19 for G; the other six are on the open list (reports/codex/open-bugs-1201.md).

I found seven issues in completed features that remain open in the current checkout. The three multi-context saving races are source-traced but **not reproduced**.

1. **MAJOR — STILL OPEN: Finish can permanently remove a set during its Undo window.**  
   [useFinishAsk.ts:51](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:51), [useFinish.ts:120](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:120)  
   Delete a set, then finish within the five-second Undo window while other sets remain. Finish proceeds without asking about the deleted set, and its Undo is no longer available on the finish screen. The open-bug record reports this reproduced and a fix held for a product decision.  
   **Fix:** Before finishing, detect deletions still within their Undo window and offer “Keep it deleted” or “Bring it back.” Preserve the Undo opportunity if the user returns to the workout.

2. **MAJOR — STILL OPEN: Machine settings can produce the wrong load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. Two machines for the same exercise can have different starting resistance, plate arrangements, or stack increments, so the displayed and saved load can be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set in another app context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [useLogRow.ts:70](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:70)  
   Log marks the draft, then waits for a paint before registering the submission. If the durable draft write fails and another app context finishes during that interval, Finish may see neither record; the delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. Under that coordination, check that the workout is active and durably register the payload before accepting Log. Retain and identify unsaved values if registration fails.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:187](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:187), [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203)  
   Two contexts submitting different values for the same draft use the draft ID as the journal key, so one entry can overwrite the other. If the other draft also failed to persist and its context closes before conflict recovery, its submitted values can be lost.  
   **Fix:** Give each submission a distinct operation ID and journal record, store the draft ID separately, and remove only the matching operation after commit or explicit discard.

5. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide a warning for memory-only values.**  
   [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)  
   If both stores refuse a draft and another context finishes the workout, retry settles the warning because the workout ended. If Finish is undone, the first context can still hold the values only in memory without a warning; closing it could lose them.  
   **Fix:** Retain the warning and values until they are durably stored or explicitly discarded. Resume safe retry when the workout reopens.

6. **MAJOR — STILL OPEN: Unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6)  
   Extra deck moves load their photos only while a deck is open. A user who loses signal before visiting one can see a card without its form demo, contrary to SPEC §0’s offline requirement. The additional download is recorded as an open product decision.  
   **Fix:** Include eligible extra deck frames in the offline download, show readiness, retry incomplete downloads, and test an unvisited card after disconnecting.

7. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

This was a targeted, read-only source review of the current checkout and relevant earlier reports. I did not run the app or tests, reproduce the races, inspect every archived report or source file, or verify layouts on a physical iPhone. No files were edited.