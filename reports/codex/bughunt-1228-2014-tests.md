STATUS: HANDLED by Claude Dec 28: nothing new, as the report says itself; the three product items are on the open list (reports/codex/open-bugs-1201.md; station settings need a stored-shape change, v1.1; deck demos offline is PLAN question 9 for G), and the five test notes repeat earlier hunts (the matrix scope is G's Dec 27 decision; the full matrix ran once on Dec 28).

I found **three product issues and five test blind spots** in completed work. All were reported earlier and remain open in the source reviewed.

This was a targeted, read-only review of the `s4-run` checkout, not an exhaustive review of the source, test suite, or report archive. I did not run the app or tests: their normal workflows write build or result files. The findings are source-traced and have not been reproduced on a phone.

### Product findings

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, and an unanswered cable exercise can inherit a shared cable answer. If a gym has two stations for the same exercise with different starting resistance, plate sides, or stack increments, the app can display or save the wrong load.  
   **Exact fix:** Give each physical station a stable gym-specific ID. Let the user select the station and associate its settings and logged loads with that ID. Ask before applying a legacy shared cable answer to a station.

2. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.** [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187)  
   Extra deck photos are loaded only while a deck is open and are excluded from the precache. A user who goes offline before seeing one can lack its form demo. The repository records the extra download scope as an open product decision.  
   **Exact fix:** Include eligible deck frames in the offline download, show download readiness, and offer a retry for incomplete downloads. Keep the honest unavailable state when a download cannot complete.

3. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [useYou.ts:24](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24)  
   If the user removes a photo, saves a new one, and then taps the earlier removal’s Undo, the old photo replaces the new one.  
   **Exact fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise preserve the newer photo and tell the user Undo could not restore the old one.

### Test blind spot audit

4. **MAJOR — STILL OPEN: The offline test imports target screens before disconnecting.** [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:33](/Users/rabah/projects/anygym/tests/helpers/offline.ts:33)  
   **Counterexample:** History is missing from the service-worker precache, but its online import makes it available to the later offline portion of the test.  
   **Exact test to add:** In separate fresh browser contexts, wait for service-worker installation and control, disconnect without explicitly importing or visiting the target, then open History, Run, Quick, and the workout logger. Assert each loads and its app-file requests succeed.

5. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.** [01-intake-first-workout.spec.ts:9](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:9)  
   **Counterexample:** A first workout fails at Finish while the golden test passes. The test also does not measure SPEC 13.3’s onboarding time or suggested-weight tap target.  
   **Exact test to add:** In one fresh-install journey, complete onboarding, start Today’s workout, log three sets, finish, and verify the saved session in History. Record onboarding elapsed time and count taps for logging at the suggested weight against the SPEC targets.

6. **MAJOR — STILL OPEN: The default UI run omits untagged tests on four matrix devices.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout flow passes on iPhones while its action is clipped on small Android; the default Android and 320-pixel projects select only `@matrix` tests. This is a coverage gap, not evidence of current clipping.  
   **Exact test to add:** At the final release gate, run with `PW_FULL_MATRIX=1` and add a configuration check that enumerates every UI spec against all seven projects. The earlier report records the owner’s decision to run the full matrix at that gate.

7. **MINOR — STILL OPEN: A duration assertion uses the production estimator as its oracle.** [quick-3.5a.test.ts:229](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:229)  
   **Counterexample:** If the estimator undercounts rest in a trimmed day, both the result and expected value can be wrong together.  
   **Exact test to add:** Use fixed trimmed and paired-workout fixtures with independently calculated set and rest times. Assert the numeric total and displayed minutes without calling `estimateDayMinutes` to construct the expectation.

8. **MINOR — STILL OPEN: A GPS hook test mocks away React’s lifecycle.** [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
   **Counterexample:** A GPS watch leaks on unmount, yet these retry tests pass because `useEffect` is replaced with a no-op.  
   **Exact test to add:** Mount the real hook with a controlled geolocation stub; simulate visibility changes and assert the old watch is cleared and a fresh watch starts. Unmount and assert the active watch is cleared.