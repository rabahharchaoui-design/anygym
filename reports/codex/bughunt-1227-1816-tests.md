STATUS: HANDLED by Claude Dec 29: nothing new; every item is a repeat that is on the open list (reports/codex/open-bugs-1201.md) or already fixed.

I found five user-facing issues and four test blind spots in the completed features I reviewed. All were reported earlier and are **STILL OPEN** in this checkout. I excluded previously reported issues whose fixes are present, including the edge-swipe classification and crash-screen safeguard.

This was a targeted, read-only source and test review, not an exhaustive audit of every file or historical report. I did not run the app or test suites or reproduce these scenarios on a physical iPhone. The repository’s status command ran, but its attempt to write a log was denied by the read-only environment.

## Product findings

1. **MAJOR — STILL OPEN: A unit change replaces a confirmed dumbbell rack.** [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym from lb to kg replaces its saved rack with a preset; switching back after the Undo opportunity does not restore the confirmed rack. The picker can offer weights the gym does not have.  
   **Fix:** Store each confirmed rack with its unit. Require the user to confirm the rack for a newly selected unit before offering its weights, and restore the previously confirmed rack when switching back.

2. **MAJOR — STILL OPEN: Machine answers can describe the wrong physical station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations for the same exercise can have different starting resistance, sides or stack steps; an unanswered cable exercise can also inherit a shared answer. The displayed or saved load can consequently describe the wrong station.  
   **Fix:** Give each station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN: An unvisited Quick exercise can lack its demo offline.** [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan. A user who loses signal and chooses an unvisited exercise outside that plan can see no form frames.  
   **Fix:** Download eligible Quick and exercise-selection frames for offline use, show download readiness, and retry incomplete downloads.

4. **MAJOR — STILL OPEN: History and workout awards load every saved run’s full route.** [runs.ts:58](/Users/rabah/projects/anygym/src/db/runs.ts:58), [finishEarned.ts:48](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   Both reads materialize full run records even when they only need summary facts. A long archive can make History and the workout finish screen slow or memory-heavy on a phone. The existing expected-failure fixture represents 200 runs with 200,000 route points; I did not measure phone performance.  
   **Fix:** Maintain lightweight run summaries separately, migrate existing runs additively, include summaries in backup and restore, and load route points only for features that need them.

5. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [useYou.ts:24](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24), [profilePhoto.ts:12](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   If a new photo is saved after a removal but before its Undo is used, Undo unconditionally replaces the newer photo with the removed one.  
   **Fix:** Restore the old photo in a transaction only if the photo row is still absent. Otherwise retain the newer photo and tell the user it was not replaced.

## Test blind spots

6. **MAJOR — STILL OPEN: Real map loading is mocked away.** [fixtures.ts:66](/Users/rabah/projects/anygym/tests/fixtures.ts:66), [tiles.ts:22](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:22)  
   **Counterexample:** The tile provider changes its response or CORS headers and the real map goes blank, while tests still pass against synthetic tiles or the offline fallback.  
   **Test to add:** Add a separately invoked, network-enabled WebKit integration test that loads the configured tile service, checks that map content renders, and reports failed requests. Retain the deterministic offline tests.

7. **MAJOR — STILL OPEN: The offline-demo regression is an expected failure.** [codex-tfa-first-offline-demo.spec.ts:17](/Users/rabah/projects/anygym/tests/codex-tfa-first-offline-demo.spec.ts:17)  
   **Counterexample:** Both demo frames fail to load, yet the suite treats that failure as expected.  
   **Test to add:** After fixing the download, remove `test.fail`. On a fresh install, wait for download readiness, disconnect, open an unvisited Quick exercise outside the current plan, and assert that both images have nonzero `naturalWidth` on the device matrix.

8. **MAJOR — STILL OPEN: The default UI run excludes many tests from part of the required device matrix.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout test passes on iPhones while its action is clipped on a small Android screen; Android and the 320 px floor run only `@matrix` cases by default. This is a coverage gap, not proof of current clipping.  
   **Test to add:** Run every UI spec with `PW_FULL_MATRIX=1` at the release gate. Add a configuration check that fails if a required spec is excluded from a required device, and retain the per-device results.

9. **MINOR — STILL OPEN: A duration assertion uses the production estimator as its oracle.** [quick-3.5a.test.ts:236](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:236)  
   **Counterexample:** If the estimator undercounts rest for a trimmed plan, both the card and the expected value can be wrong together. Other estimator tests provide independent examples, but this assertion does not independently establish this card’s duration.  
   **Test to add:** Build fixed trimmed and paired-workout fixtures with hand-calculated set and rest times. Assert the numeric total and displayed minutes without calling the production estimator to construct the expected values.