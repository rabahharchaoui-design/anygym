STATUS: HANDLED by Claude Dec 31 3:16 AM: ten items, all marked STILL OPEN by the report itself, none new. 3 is being fixed (fix-ask-leftovers-2, in second review); 1, 2, 4, 5, 6 are on open-bugs-1201.md (deferred or decided Dec 30: no extra Quick demo pre-saving for beta); 7 is the owner's matrix choice with one full-matrix run at the final gate; 8, 9, 10 are test gaps left as they are.

I found **six product issues and four test blind spots** in completed work. All were reported earlier and remain visible in the current source; the two storage races are marked where I have not reproduced them.

This was a targeted, read-only review, not an exhaustive reading of every source file, test, or archived report. I did not run the app or test suites: the project’s normal test commands write build or report artifacts. No files were edited.

**Product findings**

1. **MAJOR — STILL OPEN: Concurrent Logs can lose a submitted set.** [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:127](/Users/rabah/projects/anygym/src/db/workoutSets.ts:127)  
   Two app contexts can submit different values for the same draft. Both use the draft ID as the journal key; one successful Log deletes that key even if it now holds the other submission. If the other context closes before its conflict recovery, its checked values can be lost. An earlier report records a database-level reproduction; I did not repeat it.  
   **Fix:** Give every submission its own operation ID and journal entry, retaining the draft ID separately. Delete only the operation whose payload committed or was explicitly discarded.

2. **MAJOR — STILL OPEN: Machine answers can describe the wrong equipment.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine answers are keyed by exercise, rather than by the physical station. Two machines used for the same exercise can have different starting resistance or plate arrangements; an unanswered cable exercise can also inherit a legacy shared answer. The displayed and saved load can therefore be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its answers and logged loads with that ID. Ask before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN: Finishing can cut short a set’s Undo window.** [useFinishAsk.ts:50](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:50), [workoutFinish.ts:138](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Delete one of several logged sets and finish within the five-second Undo window. Finish can clear the deletion record without offering the set back, removing the promised Undo opportunity. The prior report identifies a reviewed fix on a held branch; it is not reflected in this path.  
   **Fix:** Hold active deletion windows before Finish commits and offer to restore or keep each deletion. If the user returns to the workout, offer Undo again.

4. **MAJOR — STILL OPEN, not reproduced: A checked set can be omitted when another context finishes.** [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft submitted, then waits for a paint before journal registration. If the durable draft write also fails and another context finishes in that interval, Finish may see neither the draft nor its journal entry; the delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including when Web Locks is unavailable. Under that coordination, verify the workout is active and durably register the submission before accepting the check; retain and identify values that could not be saved.

5. **MAJOR — STILL OPEN: Some Quick deck demos can be unavailable offline.** [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6)  
   Extra deck moves fetch their photos while a deck is open. A person who disconnects before visiting an extra card can be offered a move without its form demo. Advance download scope is recorded as an open owner decision.  
   **Fix:** Once the download scope is decided, cache eligible extra-deck frames ahead of use, show download readiness, and retry incomplete downloads. Test an unvisited card after disconnecting.

6. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.** [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workout facts use the gym’s current city. Changing it can incorrectly create or suppress a first-visit result on a later finish screen.  
   **Fix:** Snapshot the city on each session at start or finish and use that snapshot for historical calculations. Treat older sessions without a snapshot as unknown.

**Test blind spots**

7. **MAJOR — STILL OPEN: Most device projects omit untagged UI tests by default.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** A workout flow passes on the three iPhones but its primary action is covered on small Android; an untagged test never runs there by default. This is a coverage gap, not evidence of current clipping.  
   **Test to add:** At the release gate, enumerate every UI spec against all seven SPEC 13.4 projects and run with `PW_FULL_MATRIX=1`. Fail a configuration check for exclusions without an explicit reason, and assert primary actions are visible, unobscured and tappable.

8. **MAJOR — STILL OPEN: Normal map tests replace or block the real tile service.** [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:16](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:16)  
   **Counterexample:** A tile-service CORS or response-format change leaves the real map blank while tests pass with synthetic tiles or the offline fallback. There is a separately invoked live check, but it does not assert that real map features render.  
   **Test to add:** Add a network-enabled WebKit integration test that opens Run against the configured service, checks that actual map content renders, and reports failed tile requests.

9. **MINOR — STILL OPEN: A duration assertion uses production arithmetic as its oracle.** [quick-journeys-q7.spec.ts:147](/Users/rabah/projects/anygym/tests/quick-journeys-q7.spec.ts:147), [quick.ts:297](/Users/rabah/projects/anygym/tests/helpers/quick.ts:297)  
   **Counterexample:** If the shared estimator doubles rest periods, both the displayed minutes and `quickListMinutes(items)` change together, so the assertion passes.  
   **Test to add:** Use fixed single-exercise and paired-block fixtures with independently calculated set and rest times. Assert literal expected minutes on the review screen before and after removing an exercise.

10. **MINOR — STILL OPEN: The GPS retry unit test suppresses React effects.** [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
    **Counterexample:** A GPS watch could leak when the Run start screen unmounts while these tests pass because `useEffect` is a no-op.  
    **Test to add:** Mount the real hook with mocked geolocation, start a watch, dispatch hidden and visible `visibilitychange` events, and assert the old watch is cleared and a new one starts. Unmount and assert the active watch is cleared.

I did **not** repeat the earlier claim that unit-switch Undo simply overwrites the entire gym record: the current [gymUnitAnswers.ts](/Users/rabah/projects/anygym/src/db/gymUnitAnswers.ts:95) now merges changes made after the switch. The new-user tests also count taps for three sets; the remaining timing gap is that the onboarding test records automated elapsed time without asserting the under-60-second target.