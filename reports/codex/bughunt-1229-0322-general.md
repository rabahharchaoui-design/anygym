STATUS: HANDLED by Claude Dec 29: nothing new; all six are on the open list (reports/codex/open-bugs-1201.md).

The current checkout still contains six previously reported issues in completed features. Three saving scenarios are **source-traced but not reproduced**; they require two app contexts and, in some cases, a storage failure. All six are marked **STILL OPEN**.

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine answers are keyed by exercise, not physical station, and an unanswered cable exercise can inherit a shared answer. If two stations used for the same exercise have different starting resistance, plate arrangements or stack steps, the app can display and save the wrong load. This conflicts with SPEC §0’s no-bad-data rule.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared answer.

2. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set in another app context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before registering its journal entry, and registration waits until after a paint. If the durable draft write fails and another context finishes during that interval, Finish may see neither the draft nor the journal entry. The delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including where Web Locks are unavailable. Under that coordination, check that the workout is active and durably register the payload before accepting Log. Retain and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:187](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:187)  
   Two contexts submitting different values for the same draft use its ID as the journal key. One entry can overwrite the other. If the other draft also failed to persist and its context closes before conflict recovery, those submitted values can be lost.  
   **Fix:** Give each submission a distinct operation ID and journal record, store the draft ID separately, and remove only the matching operation after commit or explicit discard.

4. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide a warning for memory-only values.**  
   [draftAutoRetry.ts:106](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106), [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)  
   If both stores refuse typed values and another context finishes the workout, retry settles the warning because the workout ended. If Finish is undone, the first context can still hold the values only in memory without a warning; closing it can lose them.  
   **Fix:** Retain the warning and values until they are durably stored or explicitly discarded. Resume safe retry if the workout reopens.

5. **MAJOR — STILL OPEN: Unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:1](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:1)  
   The active gym’s ordinary exercise photos are warmed in the background, but extra deck moves load their photos only while a deck is open. A card not visited online can therefore lack its demo after signal is lost, conflicting with SPEC §0’s offline requirement. The extra download scope is recorded as an open product decision.  
   **Fix:** Include eligible extra deck frames in the offline download, show download readiness, retry incomplete downloads, and test an unvisited card after disconnecting.

6. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Changing it can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

This was a read-only, targeted source review against the spec, completed plan items and relevant prior reports. I did not run the app or tests, inject failures, or verify the layouts on a physical iPhone. No files were edited.