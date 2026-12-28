STATUS: HANDLED by Claude Dec 28: nothing new, all seven are on the open list (reports/codex/open-bugs-1201.md). Item 6 (photo Undo) is fixed on branch fix-minors-1228a, in review; item 5 is PLAN question 9 for G; items 1 and 7 need a stored-shape change (v1.1); items 2 to 4 need two copies of the app at once.

I found **seven issues in completed features** that remain in the current source. All were reported earlier and are marked **STILL OPEN**. The three multi-context saving scenarios are source-traced but **not reproduced**, so their reachability in normal use is uncertain.

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong saved load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station. Two machines used for the same exercise can have different starting resistance or plate arrangements. An unanswered cable exercise can also inherit a shared cable answer. The displayed and saved load can therefore describe the wrong equipment, breaking SPEC §0’s no-bad-data rule.  
   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and logged loads with that ID. Ask for confirmation before using a legacy shared cable answer.

2. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set in another app context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before its journal entry is registered, and registration waits until after a paint. If the durable draft mirror fails and another context finishes during that interval, Finish can see neither record. The delayed Log then encounters an ended workout, leaving the tapped set out.  
   **Exact fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. Under that coordination, check that the workout is active and durably register the submitted payload before accepting Log. Keep and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal ID. One entry can overwrite the other, and a successful Log can delete it. If the other draft also failed to persist and its context is killed before recovery, that submission can be lost.  
   **Exact fix:** Give each submission its own operation ID and journal record, storing the row ID separately. Delete only that operation’s record when it commits or the user explicitly discards it.

4. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide a warning for memory-only values.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)  
   If both stores refuse typed values and another context finishes the workout, retry clears the unsaved warning because the workout ended. If Finish is undone, the first context can still hold those values only in memory without a warning; closing it can lose them.  
   **Exact fix:** Retain the warning and values until they are durably stored or explicitly discarded. Resume safe retry when the workout reopens.

5. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187)  
   Exercise photos are excluded from the precache, and extra deck moves load their photos only while a deck is open. A user who goes offline before visiting an extra card can lack its form demo, contrary to SPEC §0’s offline requirement. The download scope is recorded as an open product decision.  
   **Exact fix:** Include eligible extra deck frames in the offline download, expose download readiness and retry, and test an unvisited extra card after disconnecting.

6. **MINOR — STILL OPEN: Photo Undo can overwrite a newer photo.**  
   [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [profilePhoto.ts:12](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   Remove a photo, choose a new one, then tap the earlier removal’s Undo: the old photo replaces the new one.  
   **Exact fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise preserve the newer photo and tell the user Undo did not replace it.

7. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Editing it can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Exact fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

This was a **read-only source review**. I consulted the current open-bug list and relevant earlier reports, but did not read every archived report or source file, run the app or tests, inject storage failures, or verify layouts on a physical iPhone. No files were edited.