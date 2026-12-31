I found **four product risks and five test blind spots** in completed work. All were reported earlier and remain visible in this checkout. The cross-context Finish race is source-traced but unverified; the intake behavior has been reproduced and is awaiting an owner decision.

This was a targeted read-only review, not an exhaustive inspection of the entire source and report archive. I did not run the app or test suites: their normal workflows write artifacts. No files were edited.

1. **MAJOR — STILL OPEN: Conflicting Logs can lose a recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)  
   Two open app copies can submit different values for the same draft. Both journal under the draft ID, so one entry can overwrite the other, and a successful Log deletes that shared entry. If the other copy closes before conflict recovery completes, its submitted values can be lost. The [earlier report](/Users/rabah/projects/anygym/reports/codex/bughunt-1231-0329-general.md) cites a database-level reproduction; I did not repeat it.  
   **Fix:** Give each submission its own operation ID and journal entry, retain the draft ID separately, and delete only the matching operation after it commits or the user discards it.

2. **MAJOR — STILL OPEN, unverified race: Finish in another copy may omit a checked set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   Log marks the row submitted, then waits for a paint before registering the journal entry. If the draft cannot be durably saved and another copy finishes during that interval, Finish may see neither the draft nor the journal entry. The delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across copies. Under that coordination, verify that the workout is active and durably register the submitted payload before accepting Log. Keep failed values visible and marked unsaved.

3. **MAJOR — STILL OPEN: Machine answers can describe the wrong physical station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical machine. Two machines used for the same exercise can have different starting resistance or plate-side counts, yet share an answer. An unanswered cable exercise can also inherit a shared cable answer. The displayed and saved load can therefore be wrong for the machine being used.  
   **Fix:** Assign each physical station a stable gym-specific ID, let the user select it, and associate its settings and logged loads with that ID. Ask before applying a legacy shared cable answer. The earlier open list records the stored-shape change as deferred.

4. **MAJOR — STILL OPEN: Redoing intake can leave the accepted plan and gym equipment in disagreement.**  
   [intake.ts:126](/Users/rabah/projects/anygym/src/db/intake.ts:126)  
   Once a gym has a workout, the `!used` guard prevents changed place and equipment answers from updating it. The accepted plan can follow the new answers while the active gym retains the old equipment. The [open list](/Users/rabah/projects/anygym/reports/codex/open-bugs-1201.md:228) records this as reproduced and awaiting the owner’s rule.  
   **Fix:** Apply explicitly changed place and equipment answers to the active gym while preserving its history, or require selection or creation of a matching gym before accepting the plan.

5. **MAJOR — STILL OPEN, test blind spot: Most UI tests do not run on four matrix devices by default.**  
   [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout test can pass on iPhones while its primary action is obscured on small Android. The Android and 320-floor projects select only `@matrix` tests by default, although SPEC 13.3 calls for every UI test on the matrix. This is a coverage gap, not evidence of current clipping.  
   **Test to add:** At the release gate, enumerate and run every UI spec on all seven projects with `PW_FULL_MATRIX=1`, accounting for project-specific skips. Assert that primary actions are visible, unobscured and tappable. The earlier report records the decision to run the full matrix at that gate.

6. **MAJOR — STILL OPEN, test blind spot: Real map loading is mocked away.**  
   [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:15](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:15)  
   **Counterexample:** The tile service changes its response or CORS headers and the real map goes blank, while tests continue to pass against synthetic tiles or the offline fallback.  
   **Test to add:** Add a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, verifies actual map content renders, and reports failed tile requests.

7. **MINOR — STILL OPEN, test blind spot: A duration assertion uses production arithmetic as its oracle.**  
   [quick-journeys-q7.spec.ts:147](/Users/rabah/projects/anygym/tests/quick-journeys-q7.spec.ts:147), [quick.ts:297](/Users/rabah/projects/anygym/tests/helpers/quick.ts:297)  
   **Counterexample:** If the estimator doubles rest periods, both the displayed duration and the test’s expected value change together, so this assertion passes.  
   **Test to add:** Use fixed single-exercise and paired-block fixtures with independently calculated set and rest times. Assert literal expected minutes on the review screen before and after removing an exercise.

8. **MINOR — STILL OPEN, test blind spot: The GPS retry unit test removes React’s lifecycle.**  
   [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
   **Counterexample:** A GPS watch could leak when the Run start screen unmounts while these retry tests pass, because their mocked `useEffect` does nothing.  
   **Test to add:** Mount the real hook with mocked geolocation, dispatch hidden and visible `visibilitychange` events, and assert that the old watch is cleared and a new one starts. Unmount and assert that the active watch is cleared.

9. **MINOR — STILL OPEN, test blind spot: The complete fresh-user journey does not measure SPEC 13’s onboarding target.**  
   [11-first-session-whole.spec.ts:99](/Users/rabah/projects/anygym/tests/golden/11-first-session-whole.spec.ts:99)  
   **Counterexample:** A mandatory onboarding step makes onboarding exceed 60 seconds, yet the complete journey still passes. Separate tap-count tests cover suggested-set taps, but do not establish the complete fresh-install timing target.  
   **Test to add:** Instrument a fresh-install walkthrough through onboarding, three committed sets, Finish and History. Measure onboarding against the under-60-second target in a documented environment, and count user taps for each suggested set separately.

I excluded the earlier unit-switch Undo finding: the current [gymSwitchUndone](/Users/rabah/projects/anygym/src/db/gymUnitAnswers.ts:95) implementation now attempts to preserve changes made after the switch.