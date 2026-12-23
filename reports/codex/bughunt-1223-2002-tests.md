The review found **three product issues still open** and five test blind spots. The product findings are source-traced; I did not reproduce them on a phone or run the test suites. I checked earlier reports against the current code and omitted findings whose fixes are present, including unfinished-run backup restoration and the interrupted-Log warning.

1. **MAJOR — STILL OPEN: An update can block a screen during a workout.**  
   [pwa.ts:27](/Users/rabah/projects/anygym/src/pwa.ts:27), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)

   If a workout starts after an update is applied but before takeover checks activity, the new service worker can remove old cached files while the page defers its reload. A later lazy-loaded screen, potentially Finish, can fail to load. Saved sets remain in IndexedDB.

   **Fix:** Coordinate workout and run starts with update application across the takeover boundary. Retain the old page’s required assets until a safe reload, or safely reload into the new version with activity state restored. Test the exact ordering described below.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)

   Settings are keyed by exercise, with a shared fallback for cable stations. Two machines used for the same exercise can have different starting resistances, loaded sides or stack increments, so the displayed and saved load can be wrong.

   **Fix:** Give each physical machine a stable ID within its gym; let the user select it, and associate its settings and saved loads with that ID. Ask for confirmation before using an inherited cable setting. This larger product change is already recorded for G’s decision in the earlier report.

3. **MAJOR — STILL OPEN: An unseen exercise demo can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)

   Exercise photos are excluded from precaching, while background warming covers the current plan and permanent substitutions. After losing signal, a user can open an unseen Quick exercise outside that plan and have no demo.

   **Fix:** Offer a reliable offline download covering eligible shipped demos, including Quick exercises. Show download readiness and a retry when it fails; verify an unvisited Quick exercise after disconnecting.

**Test blind spots**

4. **MAJOR — STILL OPEN: Takeover tests mock away the failing asset boundary.**  
   [pwaTakeover-r10.test.ts:54](/Users/rabah/projects/anygym/src/lib/__tests__/pwaTakeover-r10.test.ts:54)

   The test supplies activity answers and asserts that a mocked reload waits. It verifies the helper’s decision, but cannot show that the old page can still fetch its chunks. **Counterexample:** takeover deletes the old Finish chunk while a workout is active; this test passes and Finish fails offline.

   **Test to add:** Serve two real builds with service workers enabled. Pause build B’s takeover, start a workout on A, release takeover, disconnect, and open Finish. Assert that Finish loads and the logged set survives.

5. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.**  
   [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8)

   It neither finishes the workout nor measures onboarding time or taps as SPEC 13.3 requires. **Counterexample:** the first set saves, but the second or Finish loses data; this test remains green.

   **Test to add:** Start with an empty database, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History; record onboarding duration and the taps needed to log a set with a valid suggested weight against SPEC 13.3’s targets.

6. **MAJOR — STILL OPEN: The default UI run omits most tests on four matrix devices.**  
   [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)

   Android and the 320-wide project select only `@matrix` tests unless `PW_FULL_MATRIX` is set. **Counterexample:** an untagged workout test passes on iPhone while its primary action is unreachable on a compact Android screen.

   **Test to add:** Run the applicable UI suite with `PW_FULL_MATRIX=1` in the CI or scheduled gate, and assert from the Playwright test listing that each applicable spec is selected for all seven configured devices.

7. **MINOR — STILL OPEN: Monkey “swipes” are mouse drags, and Run is absent.**  
   [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)

   **Counterexample:** a `touch-action` regression prevents a finger from scrolling or swiping, or an overlay traps touches on Run; existing monkey cases can still pass.

   **Test to add:** Send real touch gestures supported by each test browser and first prove a known scrollable area moves. Add seeded 90-second cases for Run setup and live Run with controlled GPS; afterward assert that controls respond, navigation works and the error collector is empty.

8. **MINOR — STILL OPEN: Real map service failures are mocked away.**  
   [fixtures.ts:53](/Users/rabah/projects/anygym/tests/fixtures.ts:53)

   The deterministic suite blocks the tile host or substitutes responses. **Counterexample:** the real service changes its response or CORS policy and the map becomes blank while those tests pass.

   **Test to add:** Keep the deterministic offline tests, and add a separately scheduled network-enabled WebKit integration test that opens Run against the configured service, checks that real map content renders, and reports tile-list and tile-request failures.

This was a targeted read-only review, not an exhaustive audit of the roughly 1,000 test files or every completed plan item. No files were edited. I did not run the status helper because it writes a log, which conflicts with the requested read-only review.