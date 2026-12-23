STATUS: HANDLED by Claude Dec 24 6:15 AM: items 1 and 2 (run controls live while End saves; a first run save that fails with no warning) were not on my list: a builder is on them now, reproduce first, with test notes 6 and 9. Items 3 and 4 are product calls FOR G; 5 is in Codex's carryover2 build waiting for Grok's review. Test blind spots: 7 is answered by tests/update-takeover-tf1.spec.ts (a real service worker, two versions, live since Dec 24); 10 is the owner's decision 15 of Dec 20 (the four matrix phones run @matrix specs only); 8, 11 and 12 are logged in reports/codex/open-bugs-1201.md for the 7.5 final gate.
I found **five product issues and seven test blind spots** in completed features. All were reported earlier and are **STILL OPEN** in the current source. The product findings are source-traced; I did not reproduce the timing and storage failures on a device.

This was a targeted read-only review, not an exhaustive reading of every source file or archived report. I did not run Vitest or Playwright: the project’s runners write build, log and test-result files, and the workspace was read-only.

### Product findings

1. **MAJOR — STILL OPEN: Run controls remain active while End saves.** [runEngine.ts:345](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:345), [LiveRun.tsx:248](/Users/rabah/projects/anygym/src/screens/run/LiveRun.tsx:248)  
   End captures the finished run and stops GPS, but the existing live controls remain usable while the database write is pending. With a slow save, a runner can tap Resume and believe tracking resumed; the saved summary then replaces the screen, without recording that subsequent activity.  
   **Fix:** Set an `ending` state synchronously, display the paused snapshot and disable run controls until the write settles. On failure, restore the paused run and offer retry.

2. **MAJOR — STILL OPEN: A new run’s first save can fail without a warning.** [runEngine.ts:318](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:318)  
   If both initial save attempts fail, the catch marks the run dirty but does not set `autosaveFailed`. The run can exist only in memory without a warning until a later autosave fails; closing the app in that interval can lose it.  
   **Fix:** Set the visible autosave failure state when the initial save ultimately fails, and clear it only after a durable save succeeds.

3. **MAJOR — STILL OPEN: Machine settings can describe a different physical station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, not physical machine; unanswered cable exercises can also inherit a shared answer. Two stations for the same exercise may have different starting resistance, sides or increments, so the displayed and saved load can be wrong. The larger product change is recorded as awaiting G’s decision.  
   **Fix:** Give physical machines stable gym-specific IDs, let the user select the station, associate settings and saved loads with it, and confirm inherited settings before using them.

4. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.** [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from precaching, and background warming covers the current plan and its substitutions. Someone opening an unseen Quick exercise outside that plan without signal can get no demo. The download policy is recorded as awaiting G’s decision.  
   **Fix:** Provide a reliable offline download for eligible demos, including Quick exercises, with readiness and retry feedback.

5. **MINOR — STILL OPEN: Shortening a Quick builder session can leave an over-budget workout.** [BuilderScreen.tsx:33](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderScreen.tsx:33), [quickBuilder.ts:129](/Users/rabah/projects/anygym/src/lib/quickBuilder.ts:129)  
   Add exercises, go Back and choose a shorter duration: the selections remain and Start stays available even if their estimate exceeds the new budget. The user can start a longer workout than the duration just chosen.  
   **Fix:** Show the overage and require the user to remove exercises or choose a longer duration before Start.

### Test blind spots

6. **MAJOR — STILL OPEN: The first-save failure test does not check the warning.** [pwaRunInMemory-4.6c.test.ts:23](/Users/rabah/projects/anygym/src/hooks/__tests__/pwaRunInMemory-4.6c.test.ts:23)  
   **Counterexample:** Both initial writes fail and the run has no warning, as in finding 2; the test still passes because it checks only whether an update recognizes the in-memory run.  
   **Test to add:** Reject both initial save attempts, assert `autosaveFailed` and the visible warning before the autosave timer fires, then allow a retry and assert the warning clears only after the row is stored.

7. **MAJOR — STILL OPEN: The update takeover test mocks away the service-worker asset boundary.** [pwaTakeover-r10.test.ts:54](/Users/rabah/projects/anygym/src/lib/__tests__/pwaTakeover-r10.test.ts:54)  
   **Counterexample:** A new service worker removes the old Finish chunk during an active workout. The mocked reload/activity assertions pass, but Finish cannot load offline. This is a coverage risk; I have not established that the chunk is missing.  
   **Test to add:** Serve two real builds, start and log a set on build A, let build B take over, disconnect, then open Finish. Assert Finish loads and the set survives.

8. **MAJOR — STILL OPEN: An offline test fetches screen chunks before disconnecting.** [ship-7.3.spec.ts:40](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:40), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24)  
   **Counterexample:** A required chunk is missing from the service-worker cache, but `idleScreensLoaded` imports it online first; the subsequent offline flow can pass using the fetched module.  
   **Test to add:** On a fresh install, wait for service-worker control, disconnect without importing the screens through the helper, then open unvisited tabs and the logger, save a set and verify the required assets load offline.

9. **MAJOR — STILL OPEN: A run-finish assertion partly repeats the implementation.** [live-4.3.test.ts:210](/Users/rabah/projects/anygym/src/lib/run/__tests__/live-4.3.test.ts:210)  
   **Counterexample:** Both `finishRun` and `liveRow` omit a route break; their equality assertion still passes. The file has independent gap assertions too, but this equality does not establish persistence.  
   **Test to add:** Feed a track with a known unbridged gap, finish and restore it through the database, and assert literal break endpoints, distance and dashed route segments without constructing the expected result with `liveRow`.

10. **MAJOR — STILL OPEN: Default Playwright selection omits most UI tests on four matrix projects.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
    **Counterexample:** An untagged settings test passes on iPhone while its primary action is clipped on Small Android; the default run does not execute that test there. SPEC 13.3 calls for every UI test on the matrix.  
    **Test to add:** Run the applicable UI suite with `PW_FULL_MATRIX=1` at the required gate and check Playwright’s test listing to ensure each applicable spec is selected for all seven projects.

11. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.** [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8)  
    **Counterexample:** The first set saves, but a later set or Finish loses data; this walkthrough remains green. It also does not measure the SPEC 13.3 onboarding and tap targets.  
    **Test to add:** From an empty database, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History, and measure onboarding duration and taps to log a set when the suggested weight is right.

12. **MINOR — STILL OPEN: Monkey swipes use a mouse, and Run is absent.** [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
    **Counterexample:** A touch-action regression prevents finger scrolling, or a Run overlay traps touches, while the existing monkey cases pass.  
    **Test to add:** Send touch gestures on supported browsers and first prove a known scrollable area moves. Add seeded 90-second Run setup and live-run cases with controlled GPS; afterward assert controls respond, navigation works and the error collector is empty.