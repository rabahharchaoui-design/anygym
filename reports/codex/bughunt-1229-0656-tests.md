STATUS: HANDLED by Claude Dec 29: nothing new; the five product items are on the open list (reports/codex/open-bugs-1201.md) and the five test notes repeat hunts 1228-2014 and -2318.

I found five previously reported product risks that remain in the current source, plus five test blind spots. Three of the product risks depend on cross-context timing and storage failures; I did not reproduce them, so I’ve marked them uncertain.

This was a targeted, read-only review of completed work at commit `b11f3dda`, not an exhaustive reading of every source file and historical report. I did not run the suites: their normal commands create build, log or test-result files.

## Product findings

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a set tapped in another app context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the draft, but journal registration waits until after a paint. If the durable draft write fails and another context finishes during that interval, Finish can see neither the submission nor its journal. The delayed Log then meets an ended workout, leaving the tapped set out.  
   **Fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. While coordinated, verify that the workout is active and durably register the payload before accepting Log. If registration fails, retain the values and identify them as unsaved.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a submission’s recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:127](/Users/rabah/projects/anygym/src/db/workoutSets.ts:127)  
   Two contexts submitting different values for the same draft use the draft ID as the journal key. One entry can overwrite the other, and a successful set write deletes that key. If the other draft also failed to persist and its context is killed before conflict recovery, those values can be lost.  
   **Fix:** Assign each submission a distinct operation ID and journal entry, keeping the draft ID separately. Delete only the matching operation after its payload commits or the user explicitly discards it.

3. **MAJOR — STILL OPEN, uncertain: One context can overwrite another’s newer draft copy.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   While context A’s database transaction runs, context B can write newer input to shared localStorage and queue its database write. A can then publish its older snapshot over B’s localStorage value. If B is killed before its queued write commits, its input may be absent from both stores.  
   **Fix:** Coordinate draft publication across contexts. Before replacing localStorage, compare it with the value observed when the transaction began and merge or preserve intervening changes.

4. **MAJOR — STILL OPEN: Machine settings can produce the wrong saved load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical station, and an unanswered cable exercise can inherit a shared cable answer. Two stations used for the same exercise may have different starting resistance, loaded sides or stack increments, so the displayed and saved load can be wrong for the station in use.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and logged loads with that ID. Ask for confirmation before applying a legacy shared cable answer. The earlier report records this stored-shape change as deferred to v1.1.

5. **MAJOR — STILL OPEN: Unvisited Quick deck demos can be unavailable offline.**  
   [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6)  
   Extra deck moves load their photos only while a deck is open. If the user loses signal before visiting a card, its form demo can be unavailable. The extra download scope remains an open product decision.  
   **Fix:** Include eligible extra deck frames in the offline download, show download readiness, and retry incomplete downloads.

## Test blind spots

6. **MAJOR — STILL OPEN: The offline test imports its target screens before disconnecting.**  
   [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:33](/Users/rabah/projects/anygym/tests/helpers/offline.ts:33)  
   **Counterexample:** A History chunk missing from the service-worker precache can be fetched online by `idleScreensLoaded`; the offline test can then pass using the browser’s retained copy.  
   **Test to add:** In separate fresh contexts, wait for service-worker installation and control, disconnect without explicitly importing or visiting the target, then open History, Run, Quick and the logger. Assert that each loads and its app-file requests succeed.

7. **MAJOR — STILL OPEN: Real map loading is mocked away.**  
   [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:16](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:16)  
   **Counterexample:** The tile service changes CORS headers or its response format, leaving the real map blank while tests pass with synthetic tiles or the offline fallback.  
   **Test to add:** Add a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, verifies real map content renders, and reports failed tile requests.

8. **MAJOR — STILL OPEN: The default UI run excludes untagged tests on four matrix devices.**  
   [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout flow passes on iPhones while its action is clipped on small Android; default Android and 320-pixel projects select only `@matrix` tests. This is a coverage gap, not evidence of current clipping. The earlier report records a decision to run the full matrix at the final gate.  
   **Test to add:** At that gate, run every UI spec with `PW_FULL_MATRIX=1`; add a configuration check that fails if any required project excludes an ordinary UI spec.

9. **MINOR — STILL OPEN: A duration assertion uses production arithmetic as its oracle.**  
   [quick-3.5a.test.ts:229](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:229)  
   **Counterexample:** If the estimator undercounts rest for a trimmed plan, the card and its expected value can both be wrong while this assertion passes. Other tests cover the estimator, but this assertion does not independently verify the card’s duration.  
   **Test to add:** Use fixed trimmed and paired-workout fixtures with independently calculated set and rest times. Assert numeric totals and displayed minutes without calling the production estimator to construct expected values.

10. **MINOR — STILL OPEN: The fresh-user golden test does not cover the complete SPEC 13.3 walkthrough or measure its targets.**  
    [01-intake-first-workout.spec.ts:9](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:9)  
    **Counterexample:** A later set or Finish can fail, or onboarding can exceed 60 seconds, while this test passes after one set. Other tests cover parts of the longer flow.  
    **Test to add:** Run one fresh-install journey through onboarding, three committed sets and Finish; verify all three in History. Measure onboarding elapsed time and the taps required to log at the suggested weight against SPEC 13.3’s targets.