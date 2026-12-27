STATUS: HANDLED by Claude Dec 28: nothing new. The unit switch and the rack is fixed and merged into s4-run (ea46ac0e, ships Dec 28); the other product findings and the five test blind spots are on the open list (reports/codex/open-bugs-1201.md); the device matrix is G's decision of Dec 27 (PW_FULL_MATRIX=1 once at the final gate).

I found four product issues and five test blind spots in completed functionality. All were reported earlier and remain **STILL OPEN** in the source reviewed.

This was a targeted, read-only review. I did not run the app or test suites, reproduce the scenarios on an iPhone, or review every historical report. The required status command ran, but its attempt to write a log was denied by the read-only environment.

## Product findings

1. **MAJOR — STILL OPEN: Changing units replaces a confirmed dumbbell rack.** [equipment.ts:100](/Users/rabah/projects/anygym/src/db/equipment.ts:100)  
   Switching a gym from lb to kg replaces its saved rack with a preset. After the Undo opportunity, switching back does not restore the confirmed rack. The picker can offer weights the gym does not have.  
   **Exact fix:** Store confirmed racks separately by unit. Require confirmation of the rack in a newly selected unit before offering its weights, and restore the previously confirmed rack when switching back.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine. Two stations for the same exercise can have different starting resistance, loaded sides or stack increments. An unanswered cable exercise can also inherit a shared cable answer. The displayed or saved load can therefore describe the wrong station.  
   **Exact fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate settings and saved loads with that ID. Ask for confirmation before applying a legacy shared cable answer to a station.

3. **MAJOR — STILL OPEN: An unvisited Quick exercise can lack its demo offline.** [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan. Someone who loses signal and selects an unvisited exercise outside that plan can see no form frames.  
   **Exact fix:** Download eligible Quick and exercise-selection frames for offline use, expose download readiness, and retry incomplete downloads. Keep an honest unavailable state if a download fails.

4. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [profilePhoto.ts:12](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   If a new photo is saved after removal but before Undo is used, Undo unconditionally replaces the newer photo with the removed one.  
   **Exact fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise retain the newer photo and tell the user it was not replaced.

## Test blind spots

5. **MAJOR — STILL OPEN: Real map loading is mocked away.** [fixtures.ts:53](/Users/rabah/projects/anygym/tests/fixtures.ts:53), [tiles.ts:22](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:22)  
   **Counterexample:** The tile service changes its response or CORS headers, leaving the real map blank, while tests pass against synthetic tiles or the offline fallback.  
   **Exact test to add:** Add a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, verifies that map content renders, and reports failed tile requests. Retain the deterministic offline tests.

6. **MAJOR — STILL OPEN: The offline-demo regression is an expected failure.** [codex-tfa-first-offline-demo.spec.ts:17](/Users/rabah/projects/anygym/tests/codex-tfa-first-offline-demo.spec.ts:17)  
   **Counterexample:** Both demo frames fail to load, but the suite accepts the failed assertion.  
   **Exact test to add:** After implementing offline downloads, remove `test.fail`. On a fresh install, wait for download readiness, disconnect, open an unvisited Quick exercise outside the current plan, and assert that both frames have nonzero `naturalWidth` on each matrix device.

7. **MAJOR — STILL OPEN: The default UI suite excludes untagged tests from part of the required device matrix.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout test passes on iPhones while its primary action is clipped on a small Android screen; the Android projects and 320 px floor select only `@matrix` tests by default. This is a coverage gap, not evidence of current clipping.  
   **Exact test to add:** Run every UI spec with `PW_FULL_MATRIX=1` at the release gate, and add a configuration check that fails if any required project excludes a UI spec.

8. **MINOR — STILL OPEN: A duration assertion uses the production estimator as its oracle.** [quick-3.5a.test.ts:229](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:229)  
   **Counterexample:** If the estimator undercounts rest in a trimmed plan, both the card and the expected value can be wrong together. Other estimator tests provide independent examples, but this assertion does not independently establish the card’s duration.  
   **Exact test to add:** Create fixed trimmed and paired-workout fixtures with hand-calculated set and rest times. Assert their numeric totals and displayed minutes without calling `estimateDayMinutes` to construct the expected values.

9. **MINOR — STILL OPEN: The fresh-user golden test does not measure the complete SPEC 13.3 walkthrough.** [01-intake-first-workout.spec.ts:9](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:9)  
   **Counterexample:** Onboarding takes more than 60 seconds, or a later set or Finish fails, while this test passes after one set. Other tests cover three sets and Finish, including a fresh SE journey, but this golden test does not measure the full journey’s time and tap targets.  
   **Exact test to add:** Measure elapsed onboarding time and user taps in one fresh-install journey through three committed sets and Finish; verify all three in History and report the under-60-second and suggested-weight tap targets separately.