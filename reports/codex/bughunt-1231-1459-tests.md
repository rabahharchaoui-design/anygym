STATUS: HANDLED by Claude Dec 31 4:39 PM: product items 1 to 3 are repeats already in reports/codex/open-bugs-1201.md (v1.1, stored-shape or two-copy work). Test blind spots 4 to 8 added to that list as after-beta test work; item 5 (full phone matrix) is the owner's Dec 27 decision: PW_FULL_MATRIX=1 once at the final gate. Nothing to build before the beta.

I found **three still-open product risks and five test blind spots** in completed work. The two saving races are supported by the code paths but have not been reproduced; they require specific timing and storage failures.

This was a targeted read-only audit, not an exhaustive reading of all source, reports, or 1,199 test files. I did not run the suites: their normal commands write build and test artifacts. No files were edited.

**Product findings**

1. **MAJOR — STILL OPEN: Machine answers can produce an incorrect logged weight.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine answers are keyed by exercise, and an unanswered cable exercise can inherit the old shared cable answer. If a gym has two stations for the same exercise with different increments or starting resistance, the app can apply the wrong answer and save the wrong load.  
   **Exact fix:** Give each physical station a stable gym-specific ID, allow the user to select it, and associate its settings and logged loads with that ID. Ask for confirmation before using a legacy shared cable answer for a station.

2. **MAJOR — STILL OPEN, not reproduced: Finishing in another app context can omit a tapped set.** [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:117](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:117)  
   Logging marks the draft and waits for a paint before submitting it. If durable draft writes fail and another context finishes the workout during that interval, Finish can see neither the draft nor its journal entry; the delayed submission then finds an ended workout. The user can lose the set they just checked.  
   **Exact fix:** Coordinate Log admission and Finish across contexts, including without Web Locks. Under that coordination, check that the workout is active and durably register the submitted payload before accepting Log. Retain and identify unsaved values if registration fails.

3. **MAJOR — STILL OPEN, not reproduced: An older draft can overwrite newer input in another context.** [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   While one context’s IndexedDB transaction is underway, another can write newer input to shared localStorage and queue its own database write. The first context can then publish its older snapshot over that input. If the second context closes before its queued write commits, the newer values may be lost.  
   **Exact fix:** Coordinate draft publication across contexts. Before replacing localStorage, compare its current value with the value observed before the transaction, then merge or preserve intervening changes.

**Test blind spots**

4. **MAJOR — STILL OPEN: Real map loading is mocked away.** [fixtures.ts:54](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts:16](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:16)  
   **Counterexample:** The real tile service changes its CORS headers or response format. The map goes blank, while tests pass with synthetic tiles or the offline fallback.  
   **Test to add:** A separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, verifies real map content renders, and reports failed tile requests.

5. **MAJOR — STILL OPEN: Default Playwright runs omit ordinary UI tests on four matrix devices.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout flow passes on iPhones while its primary button is covered on small Android; the four other projects run only `@matrix` tests by default. This is a coverage gap, not proof of current clipping. The earlier report records the owner’s decision to run the full matrix at the final gate.  
   **Test to add:** At that gate, enumerate every UI spec against all seven SPEC 13.4 projects and run with `PW_FULL_MATRIX=1`; fail a configuration check for unexplained project exclusions. Assert that primary actions are visible, unobscured, and tappable.

6. **MINOR — STILL OPEN: A duration assertion repeats production arithmetic.** [quick-journeys-q7.spec.ts:147](/Users/rabah/projects/anygym/tests/quick-journeys-q7.spec.ts:147), [quick.ts:297](/Users/rabah/projects/anygym/tests/helpers/quick.ts:297)  
   **Counterexample:** If the shared estimator doubles rest periods, both the displayed minutes and the expected `quickListMinutes` value change together, so the test passes.  
   **Test to add:** Use fixed single-exercise and paired-block fixtures with set and rest times calculated independently. Assert literal expected minutes on the review screen before and after removing an exercise.

7. **MINOR — STILL OPEN: The GPS retry unit test suppresses React effects.** [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
   **Counterexample:** The start screen could leak its GPS watch on unmount while these tests pass because `useEffect` is a no-op.  
   **Test to add:** Mount the real hook with mocked geolocation, start a watch, dispatch hidden and visible `visibilitychange` events, and assert that the old watch is cleared and a new one starts. Unmount and assert that the active watch is cleared.

8. **MINOR — STILL OPEN: The complete new-user journey does not test SPEC 13’s timing and tap targets.** [11-first-session-whole.spec.ts:99](/Users/rabah/projects/anygym/tests/golden/11-first-session-whole.spec.ts:99)  
   **Counterexample:** An extra mandatory onboarding step or Log confirmation can pass the journey while exceeding the target. The journey covers the flow but does not measure onboarding time or assert the taps needed to accept a suggested set.  
   **Test to add:** Instrument a fresh-install walkthrough through onboarding, Today, three suggested sets, and Finish. Measure onboarding against the under-60-second target in a documented environment, and separately assert the SPEC 13 tap target for each suggested set.

I did **not** repeat the earlier unit-switch Undo finding: the current [gymUnitAnswers.ts:95](/Users/rabah/projects/anygym/src/db/gymUnitAnswers.ts:95) now reconciles changes made after the switch, so the old report’s whole-record overwrite description no longer matches the code.