STATUS: HANDLED by Claude Dec 28: nothing new, as the report says; the five product items are on the open list (reports/codex/open-bugs-1201.md) or with G (intake redo and gym equipment is PLAN question 13; deck demos offline is question 9; station settings are v1.1), and the five test notes repeat hunt 1228-2014 (the matrix scope is G's Dec 27 decision; the full matrix ran once on Dec 28).

I found **five product issues and five test blind spots** in completed work. All were reported before and remain **STILL OPEN** in the source reviewed. The two saving races are conditional and were not reproduced in this review.

This was a targeted, read-only review, not an exhaustive audit of every source file, test, or historical report. I did not run the app or test suites; their normal workflows write build, log, or result files. No files were edited.

### Product findings

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a set tapped in another app context.** [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft before registering its journal entry, which begins after a paint. If the IndexedDB draft mirror fails and another context finishes in that interval, Finish can see neither the submission nor its journal. The delayed Log then encounters an ended workout. The logging context reports that the set did not save, but it is absent from the finished workout.  
   **Exact fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. Under that coordination, verify the workout is active and durably register the submission before admitting it. Preserve and identify the unsaved values if registration fails.

2. **MAJOR — STILL OPEN, uncertain: Conflicting submissions can erase a recovery record.** [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two contexts submitting different values for the same draft use the same journal key. One can overwrite the other’s journal entry, and the successful set write deletes that key. If the other values also failed to persist in the draft and the app is killed before conflict recovery, those values can be lost.  
   **Exact fix:** Give each submission a distinct operation ID and journal record, retaining the row ID separately. Delete only the matching operation after its payload commits or the user discards it.

3. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. Two stations used for the same exercise can have different starting resistance, loaded sides, or stack increments, causing the displayed and saved load to be wrong for the station in use.  
   **Exact fix:** Give each physical station a stable gym-specific ID; let the user select it and associate its settings and logged loads with it. Ask for confirmation before applying a legacy shared cable answer.

4. **MAJOR — STILL OPEN: Redoing intake can leave the plan and gym equipment in disagreement.** [intake.ts:124](/Users/rabah/projects/anygym/src/db/intake.ts:124)  
   Once a gym has a workout, changing the intake place or equipment does not update that gym because the update is gated on `!used`. The accepted plan and later exercise choices can consequently use conflicting equipment information.  
   **Exact fix:** Apply explicitly changed place and equipment answers to the active gym while preserving its history, or require selection or creation of a matching gym before accepting the plan.

5. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.** [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6)  
   Extra deck moves are warmed only while a deck is open. A user who loses signal before viewing one can lack its form demo. PLAN records the extra download scope as an open product decision.  
   **Exact fix:** Include eligible extra deck frames in the offline download, show download readiness, and retry incomplete downloads.

### Test blind spot audit

6. **MAJOR — STILL OPEN: The offline test imports its target screens before disconnecting.** [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:33](/Users/rabah/projects/anygym/tests/helpers/offline.ts:33)  
   **Counterexample:** A History chunk is missing from the service-worker precache, but the test can pass because `idleScreensLoaded` imports it online and the browser retains it.  
   **Exact test to add:** In separate fresh contexts, wait for service-worker installation and control, disconnect without explicitly importing or visiting the target, then open History, Run, Quick, and the logger. Assert each loads and its app-file requests succeed.

7. **MAJOR — STILL OPEN: Real map loading is mocked away.** [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:16](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:16)  
   **Counterexample:** The tile service changes its CORS headers or response format, leaving the real map blank while tests pass against synthetic tiles or the offline fallback.  
   **Exact test to add:** Add a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, checks that actual map content renders, and reports failed tile requests.

8. **MAJOR — STILL OPEN: The default UI run omits untagged tests on four matrix devices.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout flow passes on iPhones while its primary action is clipped on small Android; the default Android and 320-pixel projects select only `@matrix` tests. This is a coverage gap, not evidence of current clipping. The earlier report records the decision to run the full matrix at the final gate.  
   **Exact test to add:** At that gate, run every UI spec with `PW_FULL_MATRIX=1`, and add a configuration check that fails if a required project excludes an ordinary UI spec.

9. **MINOR — STILL OPEN: A duration assertion uses production arithmetic as its oracle.** [quick-3.5a.test.ts:229](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:229)  
   **Counterexample:** If the estimator undercounts rest for a trimmed plan, the card and its expected value can be wrong together. Other tests cover the estimator, but this assertion does not independently verify this card’s duration.  
   **Exact test to add:** Use fixed trimmed and paired-workout fixtures with independently calculated set and rest times. Assert their numeric totals and displayed minutes without calling the production estimator to construct the expected values.

10. **MINOR — STILL OPEN: The fresh-user golden journey does not cover the complete SPEC 13.3 walkthrough or measure its targets.** [01-intake-first-workout.spec.ts:9](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:9)  
    **Counterexample:** A later set or Finish fails, or onboarding exceeds 60 seconds, while this test passes after one set. Other tests cover parts of the longer flow.  
    **Exact test to add:** Run one fresh-install journey through onboarding, three committed sets and Finish; verify all three in History. Measure onboarding elapsed time and the taps required to log at the suggested weight against the SPEC targets.