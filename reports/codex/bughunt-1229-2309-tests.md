STATUS: HANDLED by Claude Dec 29: repeats on the open list (reports/codex/open-bugs-1201.md); item 4 (redo intake at a gym already used) added there as unverified.

I found **four product risks and five test blind spots** in completed work. All nine were reported previously and remain visible in the current checkout. The cross-context saving scenarios are source-traced but **not reproduced**, as noted below.

This was a focused review, not an exhaustive reading of every source file, test, or historical report. I did not run the app or suites: their normal commands write artifacts, and this session is read-only. No files were edited.

1. **MAJOR — STILL OPEN, unconfirmed race: Finish in another context can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   Log marks the draft, but waits for a paint before registering its journal entry. If the durable draft writes fail and another app context finishes during that interval, Finish can see neither record. The delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts. Within that coordination, verify the workout is active and durably register the submitted payload before accepting Log. Keep the values visible as unsaved if registration fails.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise rather than physical machine. Two stations used for the same exercise can have different starting resistance or stack increments; an unanswered cable exercise can also inherit a previously shared cable answer. The displayed and saved load can therefore be wrong for the station in use.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and logged loads with that ID. Ask before applying a legacy shared cable answer to a station.

3. **MAJOR — STILL OPEN, unconfirmed race: Undoing a unit switch can erase newer equipment answers.**  
   [equipment.ts:118](/Users/rabah/projects/anygym/src/db/equipment.ts:118)  
   Undo restores the entire gym record from before the switch. If another context changes equipment answers before Undo, the newer answers are overwritten and later load choices can be wrong.  
   **Fix:** Reverse the switch transactionally while preserving later equipment changes and answers for both units. Detect a superseded switch and refuse a stale Undo with an explanation.

4. **MAJOR — STILL OPEN: Redoing intake can leave the accepted plan and gym equipment in disagreement.**  
   [intake.ts:124](/Users/rabah/projects/anygym/src/db/intake.ts:124)  
   Once a workout has been logged at a gym, changed place and equipment answers are not applied to that gym because the update requires `!used`. The accepted plan and later exercise choices can consequently use conflicting equipment information.  
   **Fix:** Apply explicitly changed place and equipment answers to the active gym while preserving its history, or require the user to select or create a matching gym before accepting the plan.

5. **MAJOR — STILL OPEN, test blind spot: Most UI tests do not run on four matrix devices by default.**  
   [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout test passes on the iPhones while its primary action is obscured on small Android; the four other projects select only `@matrix` tests by default. This is a coverage gap, not evidence of actual clipping.  
   **Test to add:** At the release gate, enumerate every UI spec against all seven SPEC 13.4 projects and run with `PW_FULL_MATRIX=1`. Assert that each primary action is visible, unobscured, and tappable. The earlier report records G’s decision to run the full matrix at that gate.

6. **MAJOR — STILL OPEN, test blind spot: Real map loading is mocked away.**  
   [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:15](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:15)  
   **Counterexample:** The tile service changes its response or CORS headers and the real map becomes blank, while tests pass against synthetic tiles or the offline fallback.  
   **Test to add:** Add a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, verifies that map content renders, and reports failed tile requests. Keep the deterministic offline tests.

7. **MINOR — STILL OPEN, test blind spot: The duration assertion uses the production calculation as its oracle.**  
   [quick-journeys-q7.spec.ts:147](/Users/rabah/projects/anygym/tests/quick-journeys-q7.spec.ts:147), [quick.ts:297](/Users/rabah/projects/anygym/tests/helpers/quick.ts:297)  
   **Counterexample:** If the estimator doubles rest periods, both the displayed duration and the test’s expected value change together, so this assertion still passes.  
   **Test to add:** Use fixed single-exercise and paired-block fixtures with independently calculated set and rest times. Assert literal expected minutes on the review screen before and after removing an exercise.

8. **MINOR — STILL OPEN, test blind spot: The GPS retry unit test removes React’s lifecycle.**  
   [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
   **Counterexample:** A GPS watch could leak when the Run start screen unmounts, while these retry tests still pass because `useEffect` is a no-op.  
   **Test to add:** Mount the real hook with mocked geolocation, dispatch hidden and visible `visibilitychange` events, and assert that the old watch is cleared and a new one starts. Unmount and assert the active watch is cleared.

9. **MINOR — STILL OPEN, test blind spot: No identified test measures SPEC 13’s onboarding time in the complete fresh-user journey.**  
   [11-first-session-whole.spec.ts:99](/Users/rabah/projects/anygym/tests/golden/11-first-session-whole.spec.ts:99)  
   **Counterexample:** A mandatory onboarding step makes onboarding exceed 60 seconds, yet the complete journey still passes. Separate [tap-count tests](/Users/rabah/projects/anygym/tests/tapcount.spec.ts:31) do check suggested-set taps, but they start with seeded history rather than the complete fresh-install journey.  
   **Test to add:** Instrument one fresh-install walkthrough through onboarding, Today, three committed sets, Finish, and History. Measure onboarding elapsed time against the under-60-second target in a documented environment, and count user taps for each suggested set separately.

I excluded the older profile-photo Undo finding because the current restore checks transactionally whether a newer photo exists. I also excluded the earlier expected-failure claim for the offline demo test: the current test no longer has `test.fail`, and gym-wide photo warming is now present.