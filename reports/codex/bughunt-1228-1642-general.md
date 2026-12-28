STATUS: HANDLED by Claude Dec 28: nothing new; every item is on the open list (reports/codex/open-bugs-1201.md) or a question for G in PLAN (deck demos offline: 9; intake redo and the gym's equipment: 13). The full device matrix ran once today for 7.5 and its failures are fixed and merged (baea64eb).

I found seven issues in completed features that still appear open in checkout `31abf387`. All were reported earlier. The three multi-context saving scenarios are source-traced but **not reproduced**, so their reachability in normal use remains uncertain.

1. **MAJOR — STILL OPEN, uncertain: Finish can miss a tapped set in another app context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before registering its journal entry, which waits until after a paint. If the IndexedDB draft mirror fails and another context finishes in that interval, Finish can see neither the submission nor its journal entry. The delayed Log then finds an ended workout, leaving the set out.  
   **Fix:** Coordinate Log admission and Finish across contexts, including when Web Locks is unavailable. Under that coordination, check that the workout is active and durably register the payload before accepting Log. Retain and identify unsaved values if registration fails.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:89](/Users/rabah/projects/anygym/src/db/workoutSets.ts:89)  
   Two contexts submitting different values for the same draft use the same journal ID. One journal entry can replace the other, and a successful Log can delete it. If the other draft also failed to persist and its context is killed before conflict recovery, the user can lose that submission.  
   **Fix:** Give each submission a distinct operation ID and journal record, storing the row ID separately. Delete only the matching operation when it commits or the user explicitly discards it.

3. **MAJOR — STILL OPEN, uncertain: Finish and Undo can clear a warning for memory-only values.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)  
   If both stores refuse typed values and another context finishes the workout, retry clears the unsaved warning because the workout has ended. If Finish is then undone, the first context can still hold those values only in memory without a warning; closing it can lose them.  
   **Fix:** Retain the warning and values until they are durably stored or explicitly discarded, and resume safe retry if the workout reopens.

4. **MAJOR — STILL OPEN: Machine settings can produce a wrong saved load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station. Two machines used for the same exercise can have different starting resistance or plate arrangements; an unanswered cable exercise can also inherit a shared cable answer. The displayed and saved weight can therefore describe the wrong equipment, conflicting with SPEC §0’s no-bad-data rule.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Require confirmation before applying a legacy shared cable answer. The earlier report records this as a product decision for G.

5. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187)  
   Exercise photos are excluded from the precache. Background warming covers the active gym’s ordinary eligible moves, but extra deck moves load their photos only while a deck is open. An unvisited card can therefore lack its form demo without signal, contrary to SPEC §0.  
   **Fix:** Include eligible extra deck frames in the offline download, expose readiness and retry, and test an unvisited extra card after disconnecting. PLAN records the extra-download scope as a decision for G.

6. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.**  
   [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [useYou.ts:24](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24)  
   If the user removes a photo, chooses a new one and then taps the earlier removal’s Undo, the old photo replaces the new one.  
   **Fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise preserve the newer photo and tell the user Undo did not replace it.

7. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Editing it can incorrectly create or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

This was a targeted, read-only source review. I consulted relevant prior reports and current implementations, but did not read every archived report or source file, run the app or tests, inject storage failures, or verify layouts on a physical iPhone. No files were edited.