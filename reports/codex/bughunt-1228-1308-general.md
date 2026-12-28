STATUS: HANDLED by Claude Dec 28: nothing new; all five are on the open list (reports/codex/open-bugs-1201.md): machine settings per station (v1.1), the two two-copy cases, the deck's extra moves offline (question 9 for G), the gym city.

I found five issues that remain open in checkout `3499b108`. The two saving races are source-traced but have not been reproduced.

1. **MAJOR — STILL OPEN: Machine settings can produce a wrong load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Machine settings are keyed by exercise, not by the physical station. Two machines used for the same exercise can have different starting resistance or plate arrangements. An unanswered cable exercise can also inherit a shared cable answer without confirmation. The displayed and saved load can therefore be wrong for the machine the user is using.

   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask the user to confirm a legacy shared cable answer before applying it.

2. **MAJOR — STILL OPEN, uncertain: Finish in another app context can miss a submitted set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft before its journal entry is written, which happens after a paint. If the draft’s IndexedDB mirror also fails and another tab finishes the workout during that interval, Finish can see neither the submitted draft nor the journal entry. The delayed Log then encounters an ended workout, leaving the set out.

   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before accepting the Log; retain and identify unsaved values if registration fails. Test the ordering with the mirror write failed and journal registration paused.

3. **MAJOR — STILL OPEN, uncertain: A failed draft can lose its unsaved warning after Finish and Undo elsewhere.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)

   If both stores refuse typed values and another context finishes the workout, retry clears the warning because the workout has ended. If Finish is then undone, the first context can still hold the values only in memory without warning the user. Closing it could lose them.

   **Fix:** Keep the warning and values until they are durably stored or explicitly discarded. Retry safely if the workout is reopened. Test storage failure followed by Finish, Undo and restart across two contexts.

4. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187)

   Exercise photos are excluded from the precache. Background warming covers the active gym’s ordinary eligible moves, but extra deck moves are loaded only while a deck is open. A card never shown online can consequently lack its demo in a basement, contrary to SPEC §0’s offline requirement.

   **Fix:** Include eligible extra deck frames in the offline download, show whether the download is ready, and retry incomplete downloads. Test an unvisited extra card after disconnecting. The existing plan records the extra-download scope as a decision for G.

5. **MINOR — STILL OPEN: Changing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)

   Past workouts are assigned the gym’s current city. Editing that city can incorrectly create or suppress a first-visit result on a later Finish screen.

   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

This was a targeted, read-only source review. I checked the relevant earlier reports and current implementations, but did not read all 1,394 archived reports or all source files, run the app or tests, inject storage failures, or verify layouts on an iPhone. No files were edited.