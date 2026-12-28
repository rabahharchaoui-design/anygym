STATUS: HANDLED by Claude Dec 28: nothing new; all six are on the open list (reports/codex/open-bugs-1201.md): three need two copies of the app at once, two need a stored-shape change (v1.1), deck demos offline is PLAN question 9 for G.

I found **six issues in completed functionality** that remain open in checkout `b5f06260`. The three saving scenarios are source-traced and **not reproduced**; their impact depends on multiple app contexts and storage failures.

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before registering the submission, then waits for a paint. If the durable draft write fails and another app context finishes during that interval, Finish may see neither the draft nor the journal entry. The delayed submission then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including where Web Locks are unavailable. Check that the workout is active and durably register the payload under that coordination; retain and identify unsaved values if registration fails.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200)  
   Two contexts submitting different values for the same draft use its ID as the journal key. One entry can overwrite the other. If the other draft also failed to persist and its context closes before conflict recovery, its submitted values can be lost.  
   **Fix:** Give each submission a distinct operation ID and journal record, store the draft ID separately, and remove only the matching operation after commit or explicit discard.

3. **MAJOR — STILL OPEN, uncertain: Unsaved values can lose their warning after Finish and Undo elsewhere.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)  
   If both stores refuse a draft and another context finishes the workout, retry clears the warning because the workout has ended. If Finish is undone, the first context can still hold the values only in memory without a warning; closing it could lose them.  
   **Fix:** Keep the warning and values until they are durably stored or explicitly discarded. Resume safe retry if the workout reopens.

4. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58)  
   Settings are keyed by exercise rather than physical machine, and an unanswered cable exercise can inherit a shared answer. Two stations used for the same exercise may have different starting resistance, loaded sides or stack increments, so the displayed and saved load can be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared answer.

5. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:1](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:1)  
   The active gym’s ordinary exercise photos are warmed in the background, but extra deck moves load their photos only while a deck is open. A card not visited online can therefore lack its demo after signal is lost, conflicting with SPEC §0’s offline requirement. The download scope is recorded as an open product decision.  
   **Fix:** Include eligible extra deck frames in the offline download, show download readiness, retry incomplete downloads, and test an unvisited card after disconnecting.

6. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Changing it can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

This was a targeted, read-only source review. I checked the relevant earlier reports and current implementations, but did not read every archived report or source file, run the app or tests, inject failures, or verify layouts on an iPhone. No files were edited.