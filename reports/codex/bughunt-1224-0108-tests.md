I found five product issues that remain open and seven test blind spots, listed below in severity order within each group. The findings are based on source and test inspection; I did not run the suites or reproduce them on an iPhone. The review was targeted: I checked recent reports and the open-bug register, but did not read every report in the archive. No files were edited.

**Product findings**

1. **MAJOR — STILL OPEN: Run controls remain active while End saves.** [runEngine.ts:345](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:345), [LiveRun.tsx:248](/Users/rabah/projects/anygym/src/screens/run/LiveRun.tsx:248). End takes a snapshot and detaches GPS, but leaves the old live state and controls on screen until the write finishes. If saving is slow, the runner can tap Resume and believe recording has resumed; the saved summary then replaces it, and subsequent activity is absent.  
   **Fix:** Set an `ending` state synchronously, show the paused snapshot, and disable run controls until the write settles. On failure, restore the paused run with a retry.

2. **MAJOR — STILL OPEN: The first run save can fail silently.** [runEngine.ts:318](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:318). If both initial save attempts fail, the catch marks the run dirty but does not set the visible autosave failure state. If the app closes before a later autosave reports failure, the in-memory run can disappear without warning.  
   **Fix:** Set `autosaveFailed` when the initial save ultimately fails; clear it only after a successful durable save.

3. **MAJOR — STILL OPEN: Machine settings can describe a different physical machine.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60). Settings identify an exercise, and an unanswered cable exercise can inherit a shared cable answer. Two machines for the same exercise can have different starting resistance, sides or increments, producing an incorrect displayed or saved load. This larger change is already recorded as a product decision.  
   **Fix:** Give physical machines stable gym-specific IDs, let the user select one, associate settings and loads with it, and confirm inherited settings before use.

4. **MAJOR — STILL OPEN: An unseen Quick exercise demo can be unavailable offline.** [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17). Exercise photos are excluded from precaching, and background warming covers the current plan and its substitutions. An unseen Quick exercise outside that plan can therefore have no demo without a connection. The project has recorded the download policy as a product decision.  
   **Fix:** Provide a reliable offline download of eligible demos, including Quick exercises, with readiness and retry feedback.

5. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.** [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28). The visual coverage map has no equivalent text, so a VoiceOver user cannot review which muscles their picks cover.  
   **Fix:** Expose text derived from the same confirmed coverage data, update it after Add and Undo, and state when coverage is unknown.

**Test blind spots**

6. **MAJOR — STILL OPEN: The update takeover test mocks away the asset boundary.** [pwaTakeover-r10.test.ts:54](/Users/rabah/projects/anygym/src/lib/__tests__/pwaTakeover-r10.test.ts:54). It checks activity answers and a mocked reload, not whether the old page can still load its chunks. **Counterexample:** a new service worker removes the old Finish chunk while a workout is active; this test passes, but Finish fails offline.  
   **Test to add:** Serve two real builds with service workers. Pause build B’s takeover, start and log a set on A, release takeover, disconnect, and open Finish. Assert that Finish loads and the set survives.

7. **MAJOR — STILL OPEN: The initial-save failure test does not check the warning.** [pwaRunInMemory-4.6c.test.ts:23](/Users/rabah/projects/anygym/src/hooks/__tests__/pwaRunInMemory-4.6c.test.ts:23). It rejects the initial save but asserts only that the update mechanism detects an active in-memory run. **Counterexample:** finding 2 occurs and this test remains green.  
   **Test to add:** Reject both initial save attempts; before advancing the autosave timer, assert `autosaveFailed` and the visible warning. Allow a retry and assert the warning clears only after the row is stored.

8. **MAJOR — STILL OPEN: A run-finish assertion partly repeats the implementation.** [live-4.3.test.ts:210](/Users/rabah/projects/anygym/src/lib/run/__tests__/live-4.3.test.ts:210). It compares `finishRun` with `liveRow`, so a shared omission can pass. The file also has useful independent gap assertions, but this comparison does not establish persistence. **Counterexample:** both functions omit a route break, and the equality still passes.  
   **Test to add:** Feed a track with a known unbridged gap, finish and restore it through the database, then assert literal break endpoints, distance and dashed route segments without using `liveRow` to construct the expected result.

9. **MAJOR — STILL OPEN: Offline coverage warms screens while still online.** [ship-7.3.spec.ts:40](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:40), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24). The helper imports the screen chunks before disconnecting. **Counterexample:** a required chunk is absent from the service worker cache but was fetched by the helper, so the later offline flow passes. This is a coverage risk; I have not established that a chunk is missing.  
   **Test to add:** After a fresh install and service-worker control, disconnect without calling `idleScreensLoaded`; open previously unvisited tabs and the logger, save a set, and assert the required chunks were served from the offline cache.

10. **MAJOR — STILL OPEN: Default Playwright runs omit most UI tests on four matrix projects.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50). Those projects select only `@matrix` tests unless `PW_FULL_MATRIX` is set, while SPEC 13.3 calls for every UI test on the matrix. **Counterexample:** an untagged settings test passes on iPhone while its primary action is clipped on Small Android.  
    **Test to add:** Run the applicable UI suite with `PW_FULL_MATRIX=1` at the required gate, and check Playwright’s test listing to ensure each applicable spec is selected for all seven projects.

11. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.** [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8). It does not complete SPEC 13.3’s three-set journey or measure onboarding time and logging taps. **Counterexample:** the first set saves, but a later set or Finish loses data; this walkthrough remains green.  
    **Test to add:** Start with an empty database, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History, and measure onboarding duration and taps to log a set with a valid suggested weight against the spec targets.

12. **MINOR — STILL OPEN: Monkey swipes use a mouse, and Run is absent.** [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28). **Counterexample:** a touch-action regression blocks finger scrolling, or a Run overlay traps touches, while the existing monkey cases pass.  
    **Test to add:** Send touch gestures on the supported browsers and first prove a known scrollable area moves. Add seeded 90-second Run setup and live-run cases with controlled GPS; afterward assert controls respond, navigation works and the error collector is empty.