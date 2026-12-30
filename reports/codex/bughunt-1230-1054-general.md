STATUS: HANDLED by Claude Dec 30 10:57 AM: six repeats, none new. 1 is PLAN question 19 (fix built on fix-ask-leftovers-2, waits for the owner's yes); 2 to 6 are already in open-bugs-1201.md as open product calls or unreproduced races.

I found six issues in completed functionality that still appear open in this checkout. All were reported previously. The cross-context and update races are based on source inspection and have not been reproduced here.

1. **MAJOR — STILL OPEN: Finishing can cut short a set’s Undo window.**  
   [useFinishAsk.ts](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:50), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:135)  
   Delete one of multiple logged sets and finish within the five-second Undo window. Finish can proceed and leave no way to bring that set back, contrary to SPEC §13.1.  
   **Fix:** Hold active deletion windows before Finish and ask whether to restore each set or keep it deleted. If the user returns to the workout, restore the Undo offer.

2. **MAJOR — STILL OPEN: Machine answers can produce the wrong weight.**  
   [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Answers are keyed by exercise, not physical station. Two machines used for the same exercise can have different starting resistance or plate-side counts but share an answer. An unanswered cable exercise can also inherit an older shared cable answer. The displayed and saved weight can consequently describe a different machine.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN: Undoing a unit switch can erase newer equipment answers.**  
   [equipment.ts](/Users/rabah/projects/anygym/src/db/equipment.ts:119)  
   Undo writes back almost the whole gym record from before the switch. If equipment settings changed in another app context in the meantime, those newer answers are overwritten, so later weight picks can use outdated settings.  
   **Fix:** Reverse the switch transactionally while preserving subsequent equipment changes and both units’ answers. Detect a superseded switch and refuse stale Undo with an explanation.

4. **MAJOR — STILL OPEN, uncertain: Finish in another context may omit a tapped set.**  
   [useLogRow.ts](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:55), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   The row is marked submitted before journal registration, which waits until after a paint. If the durable draft write fails and another context finishes in that interval, Finish may see neither the draft nor the journal; the later Log encounters an ended workout. This failure sequence needs a reproduction test.  
   **Fix:** Coordinate Log admission and Finish across contexts, including where Web Locks is unavailable. Verify the workout is active and durably register the submitted payload under that coordination before accepting the check; retain and identify unsaved values if registration fails.

5. **MAJOR — STILL OPEN, uncertain: An update can remove files needed during a workout.**  
   [pwaUpdate.ts](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67), [pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts:41)  
   A workout can start after the last idle check but before service-worker takeover. Reload is then deferred, but the old page’s cached files may already be removed; an offline lazy-loaded screen can fail during the workout. This race has not been reproduced here.  
   **Fix:** Coordinate workout and run admission with update activation, and retain the old version’s assets until its clients have safely transitioned. Test offline takeover concurrent with starting a workout.

6. **MAJOR — STILL OPEN: Some Quick deck demos are unavailable offline.**  
   [gymPhotoWarm.ts](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:1)  
   Extra deck moves fetch their photos only while a deck is open. If a user loses signal before visiting an extra card, its form demo can be missing, conflicting with SPEC §§0 and 20.3. The existing report records the extra download scope as an open product decision.  
   **Fix:** Cache eligible extra deck frames ahead of use, show whether the offline download is ready, and retry incomplete downloads. Test an unvisited extra card after disconnecting.

This was a targeted, read-only source review; it was not an exhaustive audit of every source file or archived report. I did not run the app, fault-injection tests, or a physical iPhone check. The required status command attempted to write a log, which the read-only sandbox blocked. No files were edited.