STATUS: HANDLED by Claude Dec 29: nothing new; the product items and test blind spots are on the open list (reports/codex/open-bugs-1201.md); the full device matrix runs once at the final gate, as the owner decided Dec 27.

I found **four still-open product risks and four test blind spots** in completed work. The cross-context saving scenarios are source-traced but have not been reproduced, so I’ve marked that uncertainty.

This was a targeted read-only review of the current checkout, the consolidated prior findings, recent Codex reports, and relevant source and tests—not an exhaustive inspection of the report archive or all 1,153 test files. I did not run the app or suites because their normal workflows write artifacts. No files were edited.

### Product findings

1. **MAJOR — STILL OPEN: Machine answers can describe the wrong physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine settings are keyed by exercise, and an unanswered cable exercise can inherit a shared cable answer. At a gym with two stations for the same exercise, their starting resistance, stack increments or plate arrangements can differ. The app can consequently display and save the wrong load.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and logged loads with that ID. Ask before applying a legacy shared cable answer to a station.

2. **MAJOR — STILL OPEN, not reproduced: A tapped set can be omitted when another context finishes the workout.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   Log marks the draft, then waits for a paint before registering the submission. If its durable draft writes fail and another app context finishes in that interval, Finish can see neither the draft nor its journal entry. The delayed submission then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify that the workout is active and durably register the submitted payload before accepting Log; retain and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, not reproduced: Undoing a unit switch can erase newer equipment answers.**  
   [equipment.ts:117](/Users/rabah/projects/anygym/src/db/equipment.ts:117)  
   Undo writes the entire gym record from before the switch. If another context changes equipment answers before Undo, those changes are overwritten, potentially affecting later load calculations.  
   **Fix:** Reverse the unit switch transactionally while preserving subsequent equipment changes and both units’ answers. Detect a superseded switch and refuse a stale Undo with an explanation.

4. **MAJOR — STILL OPEN, not reproduced: An unsaved warning can disappear while values exist only in memory.**  
   [draftAutoRetry.ts:106](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106), [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)  
   If both stores refuse a draft in context A, context B finishes the workout, and A’s retry observes the ended workout, A calls `draftsSettled`. If Finish is then undone, A can retain memory-only values without the warning; closing it can lose them.  
   **Fix:** Keep dirty memory-only drafts and their warning until they are durably stored or explicitly discarded. Reconcile and retry safely if the workout is reopened.

### Test blind spots

5. **MAJOR — STILL OPEN: The default Playwright run omits most UI tests on four matrix devices.**  
   [playwright.config.ts:52](/Users/rabah/projects/anygym/playwright.config.ts:52)  
   **Counterexample:** An untagged workout flow can pass on the iPhones while its primary action is covered on small Android. The four other projects run only `@matrix` tests by default; CI’s golden job runs iPhone 15.  
   **Test to add:** At the release gate, enumerate every UI spec against all seven SPEC 13.4 projects and run them with `PW_FULL_MATRIX=1`. Remove or explicitly account for per-test project skips. Include an assertion that each primary action is visible, unobscured and tappable.

6. **MINOR — STILL OPEN: A duration assertion uses the app’s own calculation as its oracle.**  
   [quick-journeys-q7.spec.ts:147](/Users/rabah/projects/anygym/tests/quick-journeys-q7.spec.ts:147), [quick.ts:297](/Users/rabah/projects/anygym/tests/helpers/quick.ts:297)  
   **Counterexample:** If the estimator doubles rest periods, both the displayed minutes and `quickListMinutes(items)` change together, so the assertion passes.  
   **Test to add:** Use fixed single-exercise and paired-block fixtures with independently calculated set and rest times. Assert literal expected minutes on the review screen before and after removing an exercise.

7. **MINOR — STILL OPEN: The GPS retry unit test mocks away React effects.**  
   [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
   **Counterexample:** A GPS watch could leak when the Run start screen unmounts, while these retry tests still pass because `useEffect` is a no-op.  
   **Test to add:** Mount the real hook with mocked geolocation, start a watch, dispatch hidden and visible `visibilitychange` events, and assert the old watch is cleared and a new one starts. Unmount and assert the active watch is cleared.

8. **MINOR — STILL OPEN: The complete new-user journey does not establish SPEC 13’s timing and tap targets.**  
   [11-first-session-whole.spec.ts:99](/Users/rabah/projects/anygym/tests/golden/11-first-session-whole.spec.ts:99)  
   The golden journey covers onboarding, a full workout, Finish and History, but does not assert onboarding under 60 seconds or the taps needed to accept a suggested set. **Counterexample:** An added mandatory onboarding step or extra Log confirmation can pass the journey while exceeding those targets.  
   **Test to add:** Instrument a fresh-install walkthrough through onboarding, Today, three suggested sets and Finish. Assert the under-60-second onboarding target in a documented test environment and separately count at most two user taps per suggested set.

One earlier offline-test finding is now covered by [offline-unvisited-75.spec.ts](/Users/rabah/projects/anygym/tests/offline-unvisited-75.spec.ts:21), which opens previously unvisited screens after disconnecting and checks that their files came from the service worker. I therefore have not counted it as an open blind spot.