STATUS: HANDLED by Claude Dec 31 4:39 PM: all five are repeats already in reports/codex/open-bugs-1201.md (station settings, two-copy journal, Quick deck demos offline per the owner's answer 9, Log before journal, gym city). Nothing new.

I found five issues in completed features that remain in this checkout. All were reported earlier and are marked **STILL OPEN**. The two-copy data-loss issue was reproduced at the database level in an earlier report; this review did not repeat that test.

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong weight.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine answers are keyed by exercise, not by physical station. If a gym has two machines for the same exercise with different starting resistance or plate-side counts, the app can apply one machine’s answer to the other and show and save the wrong total. An unanswered cable station can also inherit a shared cable answer.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: Conflicting Logs can lose submitted values.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:128](/Users/rabah/projects/anygym/src/db/workoutSets.ts:128)  
   Two open copies can submit different values for the same draft. Both use the draft ID as their journal key, and a successful save deletes that shared entry. If the other copy closes before conflict recovery completes, its submitted values can disappear.  
   **Fix:** Assign each submission a unique operation ID, separate from the draft ID. Journal each operation independently and remove only its own entry after it commits or the user discards it.

3. **MAJOR — STILL OPEN: Some Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172)  
   Extra deck moves fetch their photos only while a deck is open, and exercise photos are excluded from the app-shell precache. After going offline, a user can encounter an unvisited extra card without its form demo, despite SPEC §0’s offline-first requirement.  
   **Fix:** Download eligible extra deck frames ahead of use, show whether the offline download is ready, and retry incomplete downloads. Test an unvisited extra card after disconnecting.

4. **MAJOR — STILL OPEN, unverified: Finish in another copy may omit a checked set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [useLogRow.ts:67](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:67)  
   The row is marked submitted before its journal registration, which waits until after a paint. If the durable draft write fails and another copy finishes in that interval, Finish may see neither the draft nor its journal entry; the delayed Log then encounters an ended workout. This timing and storage-failure combination has not been reproduced in this review.  
   **Fix:** Coordinate Log admission and Finish across copies. Under that coordination, verify the workout is active and durably register the submission before accepting the check. Keep failed submissions visible as unsaved.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts derive their city from the gym’s current record. Changing that city can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

This was a read-only source review, not an exhaustive device test. I did not run the app, fault-injection tests, or a physical iPhone test. No files were edited.