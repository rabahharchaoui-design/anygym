STATUS: HANDLED by Claude Dec 31 3:36 AM: six repeats, none new. 4 is fixed on s4-run now (fix-ask-leftovers-2 merged); the rest are on open-bugs-1201.md (deferred to v1.1 or decided Dec 30).

I found six issues in completed features. All were reported previously and remain present in this checkout. I checked the relevant source and earlier reports, but did not run the app, fault-injection tests, or a physical iPhone test.

1. **MAJOR — STILL OPEN: Machine settings can produce the wrong weight.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical station. Two machines used for the same exercise can have different starting resistance or plate-side counts, yet the app can apply the first machine’s answer to the second. An unanswered cable exercise can also inherit a shared cable answer. The displayed and saved weight can therefore be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two open copies can submit different values for the same draft. Both use the draft ID as their journal key, so one submission can overwrite the other, and a successful Log deletes that shared entry. If the other copy closes before its conflict recovery completes, its submission can be lost. The earlier [open-bugs record](/Users/rabah/projects/anygym/reports/codex/open-bugs-1201.md:248) reports a database-level reproduction; I did not repeat it.  
   **Fix:** Give each submission a distinct operation ID and journal entry, retaining the draft ID separately. Delete only the matching operation after it commits or the user explicitly discards it.

3. **MAJOR — STILL OPEN, uncertain: Finish in another copy may omit a checked set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   The row is marked submitted before journal registration, which waits until after a paint. If the durable draft write fails and another app copy finishes in that interval, Finish may see neither the draft nor its journal entry; the delayed Log then encounters an ended workout. This timing and storage-failure combination remains unverified.  
   **Fix:** Coordinate Log admission and Finish across app copies. Under that coordination, verify the workout is active and durably register the submission before accepting the check. Keep the values visible and identify them as unsaved if registration fails.

4. **MAJOR — STILL OPEN: Finish can cut short a set’s Undo window.**  
   [useFinishAsk.ts:50](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:50), [workoutFinish.ts:138](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   After deleting one of several logged sets, finishing within the five-second Undo window can finalize the deletion before the user has the promised opportunity to undo it.  
   **Fix:** Hold active deletion windows before Finish commits and offer to restore each set or keep it deleted. If the user returns to the workout, restore the Undo offer.

5. **MAJOR — STILL OPEN: Some Quick deck demos can be missing offline.**  
   [gymPhotoWarm.ts:1](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:1), [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172)  
   Extra deck moves load their photos only while a deck is open, and exercise photos are excluded from the app-shell precache. A user who disconnects before an extra card’s photos have been fetched can encounter a card without its form demo, contrary to SPEC §§0 and 20.3.  
   **Fix:** Download eligible extra deck frames ahead of use, expose whether the offline download is ready, and retry incomplete downloads. Test an unvisited extra card after disconnecting.

6. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:48](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   Past workouts derive their city from the gym’s current record. Changing that city can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

I excluded prior findings about unit-switch rack replacement, dumbbell display precision, and edge-swipe scrolling because the corresponding fixes are present in this checkout. No files were edited.