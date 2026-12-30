STATUS: HANDLED by Claude Dec 30 6:54 PM: eight repeats by its own count, none new. All are on open-bugs-1201.md: station ids and the journal slot change wait for v1.1 as stored-shape changes, the Undo window at Finish is PLAN question 19, the stale 'Keep it deleted' is by design, the rest are unreproduced races.

I found **eight previously reported issues that still appear open** in the current checkout. The cross-context and update races are based on source inspection; I did not reproduce them. Ordered by severity:

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong weight.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine answers are keyed by exercise rather than physical station. Two machines used for the same exercise can have different starting resistance or plate-side counts but share an answer. An unanswered cable station can also inherit a shared cable answer. The displayed and saved weight may therefore describe the wrong machine.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Require confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: Finish can cut short a set’s Undo window.**  
   [useFinishAsk.ts:50](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:50), [workoutFinish.ts:138](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Delete one of several logged sets and finish within the five-second Undo window. Finish can remove the deletion record without offering the set back, so the user loses an Undo opportunity promised by SPEC §13.1. A fix is reported on a held branch, but is not in this checkout.  
   **Fix:** Hold live deletion windows before Finish commits and ask whether to restore each set or keep it deleted. If the user returns to the workout, restore the Undo offer.

3. **MAJOR — STILL OPEN: A stale “Keep it deleted” can remove a set restored in another copy.**  
   [tombstones.ts:163](/Users/rabah/projects/anygym/src/db/tombstones.ts:163)  
   If Undo fails in one app context, another context restores the set, and the user then answers the first context’s stale “Keep it deleted” question, the matching deletion token can let that answer remove the restored set. The prior report records a database-level reproduction; I did not repeat it.  
   **Fix:** Record the identity of the restore attempt and reject a cancellation when a later explicit restore superseded it. Refresh the stale question and tell the user the set is back.

4. **MAJOR — STILL OPEN, uncertain: A checked set can be omitted by Finish in another copy.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft submitted before journal registration, which waits until after a paint. If the durable draft write fails and another context finishes in that interval, Finish may see neither the draft nor its journal entry; the delayed Log then encounters an ended workout. This failure sequence needs a reproduction test.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submission before accepting the check. Keep and identify unsaved values if registration fails.

5. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the draft ID as the journal key. One entry can overwrite the other and a successful Log can delete it. If the other draft also failed to persist and its context closes before conflict recovery, that submission can be lost.  
   **Fix:** Assign each submission a distinct operation ID and journal record, retaining the draft ID separately. Delete only the matching operation after it commits or the user explicitly discards it.

6. **MAJOR — STILL OPEN, uncertain: An update can remove files needed during a workout.**  
   [pwaUpdate.ts:67](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67), [pwaUpdate.ts:137](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   A workout can start after the last idle check but before service-worker takeover. Reload is then deferred, but the old page’s cached files may already be removed; a later lazy-loaded screen can fail offline. I did not reproduce this race.  
   **Fix:** Coordinate workout and run admission with update activation, and retain old-version assets until their clients have safely transitioned. Test offline takeover concurrent with starting a workout.

7. **MAJOR — STILL OPEN: Some Quick deck demos are unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6)  
   Extra deck moves fetch their photos only while a deck is open. If the user loses signal before visiting an extra card, its form demo can be missing, contrary to SPEC §§0 and 20.3. The download scope is recorded as an open product decision.  
   **Fix:** Cache eligible extra deck frames ahead of use, show whether the offline download is ready, and retry incomplete downloads. Test an unvisited extra card after disconnecting.

8. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts derive their city from the gym’s current record. Changing that city can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

This was a targeted, read-only source review, not an exhaustive audit of every source file or archived report. I checked relevant earlier reports and current code; I did not run the app, fault-injection tests, or a physical iPhone test. No files were edited.