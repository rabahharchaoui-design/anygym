The review found **seven previously reported issues that remain open in the current source**. The two timing-related findings are traced through code; I did not reproduce them in multiple app contexts or on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its journal registration completes. If another context finishes during that interval, the finished workout can omit the tapped set.  
   **Fix:** Register the submission under the same cross-context session lock as Finish and check that the workout is still active under that lock. Keep the row visibly pending until registration succeeds; if Finish wins, retain the values and explain that the set was not accepted. Provide coordination when Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:98](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:98), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after journaling a submission but before committing the set, recovery preserves its values but presents an ordinary unchecked row. Someone who already tapped Log may believe the set was saved.  
   **Fix:** Carry recovered submission status into the row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Restoring a backup silently drops an unfinished run.**  
   [backup.ts:40](/Users/rabah/projects/anygym/src/db/backup.ts:40)  
   A backup taken during a run can contain its recorded route and progress, but restore filters that run out. A user relying on the backup loses that data without warning.  
   **Fix:** Restore the run safely paused with its recorded data intact. Until that is supported, prevent backup during an active run and explain why.

4. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts after an update is applied but before takeover checks activity, the new service worker can remove old cached assets while the page waits to reload. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain stored.  
   **Fix:** Coordinate activity starts with update application across the takeover boundary, and retain the old assets needed by the current page until a safe reload. Test a start between application and takeover.

5. **MAJOR — STILL OPEN: Stack weights are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37)  
   The picker builds its pins from the gym default while the machine question starts closed. For example, it can offer and save a 35 lb pin on a machine marked in 10 lb increments.  
   **Fix:** Require confirmation or entry of the machine’s increment before enabling pin selection; present the gym default as a suggestion.

6. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   Incomplete or invalid range input is ignored, leaving the previous range saved. “Looks right” can remain enabled, and the workout picker can offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when the input becomes incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are turned off.

7. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can therefore have no demo after signal is lost.  
   **Fix:** Download eligible demo frames for offline use after first load, expose download readiness, and test an unseen Quick exercise outside the plan after disconnecting.

**Test blind spot audit**

8. **MAJOR — Vitest asserts takeover waiting without testing asset availability.**  
   [pwaTakeover-r10.test.ts:54](/Users/rabah/projects/anygym/src/lib/__tests__/pwaTakeover-r10.test.ts:54) supplies mocked activity answers and asserts that reload waits. That repeats the helper’s intended decision but cannot establish that the old page can still load its assets. **Counterexample:** a workout begins during takeover, the old Finish chunk is removed, and the unit test passes while Finish fails.  
   **Test to add:** In a browser integration test with two service-worker versions, pause takeover after update application, start a workout, complete takeover, then open Finish. Assert that Finish loads and the saved workout remains accessible without an unsafe reload.

9. **MAJOR — Real map loading is mocked away.**  
   [fixtures.ts:53](/Users/rabah/projects/anygym/tests/fixtures.ts:53) blocks the tile host; tests that need a map use synthetic responses. **Counterexample:** the real tile endpoint changes its response or CORS policy, leaving the map blank while deterministic tests pass.  
   **Test to add:** Run a separate network-enabled WebKit integration test against the configured tile service. Open Run, assert real map content renders, and fail on tile-list or tile request errors. Keep the offline tests.

10. **MAJOR — The SPEC 13.3 fresh-user walkthrough ends after one set.**  
    [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8) does not finish the workout or measure onboarding time and taps. **Counterexample:** the first set works but the second set or Finish loses data; this walkthrough still passes.  
    **Test to add:** From a fresh install, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History, record onboarding duration and tap counts, and check them against SPEC 13.3’s targets.

11. **MAJOR — The run golden journey is skipped, and monkey coverage omits Run.**  
    [09-run-start-pause-finish.spec.ts:7](/Users/rabah/projects/anygym/tests/golden/09-run-start-pause-finish.spec.ts:7), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
    **Counterexample:** a run saves but fails to appear in History, or a Run control becomes stuck after rapid interactions; the named golden test remains skipped and the monkey test never visits Run.  
    **Tests to add:** Replace the placeholder with a controlled-GPS start, pause, resume and finish journey that verifies the saved run in History. Add seeded 90-second monkey cases for Run start and live Run, asserting controls remain usable and the error collector stays empty.

12. **MAJOR — The full SPEC 13.3 device matrix is conditional.**  
    [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50) limits Android and the 320-wide project to `@matrix` tests unless `PW_FULL_MATRIX` is set. **Counterexample:** an untagged workout test passes on iPhone while its primary button is unreachable on compact Android.  
    **Test to add:** Run the UI suite with `PW_FULL_MATRIX=1` in CI or a scheduled gate, and verify that every applicable UI spec is selected for each configured device.

This was a read-only review. I did not run the app or test suites, inject failures, or test on a physical iPhone. The required status helper ran, but the read-only sandbox denied its attempt to write a log.