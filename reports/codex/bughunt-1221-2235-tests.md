The highest-risk issues I could substantiate are in interrupted workout saves and weight entry. All six findings below were reported previously and are **STILL OPEN** in the current source. The cross-context race is a code-traced scenario; I did not reproduce it in a running app.

1. **MAJOR — STILL OPEN: Finish can overtake a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223)  
   A Log tap records the submitted draft before its IndexedDB journal transaction begins. If another tab finishes in that interval, the finished workout can omit the tapped set.  
   **Fix:** Coordinate submission registration and Finish with the same cross-context session lock. Under that lock, verify the session is active and register the submission before Finish can proceed. If Finish wins, retain the input and tell the user the set was not accepted. Provide a fallback where Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after journaling a submission but before committing the set, recovery retains the values but presents an ordinary unchecked row. A user who already tapped Log may leave it unlogged without realizing it.  
   **Fix:** Carry the recovered submission state into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after a successful commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Stack weights can be selected before the machine’s increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37)  
   The selector builds pins from the gym default while the first-use question starts closed. For example, a machine with 10 lb increments can offer and save a 35 lb pin that does not exist.  
   **Fix:** Require confirmation or entry of the machine’s increment before offering loggable pins. Present the gym default as a suggestion, not a confirmed value.

4. **MAJOR — STILL OPEN: An unseen Quick exercise can lose its demo offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and warming covers the current plan rather than every Quick exercise. After first load, an unseen exercise outside that plan can have no demo when the phone is offline.  
   **Fix:** Download eligible demo frames for offline use after first load and expose download readiness. Test an unseen Quick exercise outside the active plan after disconnecting.

5. **MINOR — STILL OPEN: A valid dumbbell weight can be displayed as a different weight.**  
   [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A rack from 2.5 to 3.75 lb in 0.625 lb increments includes a 3.125 lb dumbbell. The app can save 3.125 lb while displaying **3.1 lb**.  
   **Fix:** Display accepted rack weights exactly, or restrict rack inputs to the precision the app can display. Only round values explicitly identified as approximate.

6. **MINOR — STILL OPEN: VoiceOver cannot read Quick builder muscle coverage.**  
   [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:335](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:335)  
   The coverage graphic is hidden from assistive technology and has no equivalent muscle list. A VoiceOver user cannot review the coverage of exercises they added.  
   **Fix:** Provide a text equivalent from the same confirmed coverage data, update it after Add and Undo, and state when coverage is unknown.

**Test blind spots**

- **Mocked away — real map loading.** [fixtures.ts:53](/Users/rabah/projects/anygym/tests/fixtures.ts:53) blocks the tile service, and [tiles.ts:1](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:1) substitutes a synthetic tile list and empty tiles. A changed tile endpoint, response format, or CORS policy could leave real users with a blank map while these tests pass. **Add:** a separately invoked, network-enabled integration test against the configured tile service that loads a real map in WebKit and checks for rendered map content and failed requests. Keep the deterministic offline tests too.

- **Implementation-derived expected result — plate solver.** [plates.spec.ts:215](/Users/rabah/projects/anygym/tests/plates.spec.ts:215) calls the production `solvePlates` to construct the expected 102.5 kg representation. If the solver chooses an incorrect combination and the UI displays the same combination, that comparison can pass. **Add:** a fixed independent expectation for the actual inventory: assert each displayed plate and independently sum the bar and both sleeves to exactly 102.5 kg. Include a deliberately unrepresentable target and assert it is rejected or identified as approximate.

- **SPEC 13.3 walkthrough incomplete.** [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8) stops after one set; it does not finish the workout or measure the requested onboarding time and tap counts. A regression on the second or third set, or Finish, can pass this walkthrough. **Add:** extend the fresh-install journey through three committed sets and Finish, verify all three in History, and record onboarding duration and taps—including the suggested-weight set flow—against the SPEC targets.

- **SPEC 13.3 main-screen monkey coverage misses Run.** [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28) enumerates Today, Plans, workout views, History and Settings, but no Run screen. A Run sheet or control can become stuck without this audit exercising it. **Add:** seeded 90-second monkey cases for Run start and a live run, with controlled GPS; assert the controls remain usable, a run can be paused or ended, and the error collector is empty.

- **SPEC 13.3 device matrix is conditional.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50) limits Android and the 320-width project to `@matrix` tests unless `PW_FULL_MATRIX` is set. A non-tagged workout test can therefore pass on iPhones while its primary button is unreachable on a compact Android phone. **Add:** a full-matrix CI or scheduled run with `PW_FULL_MATRIX=1`, including an assertion that each non-ignored UI spec is selected for every configured project.

- **Run golden journey is still a placeholder.** [09-run-start-pause-finish.spec.ts:7](/Users/rabah/projects/anygym/tests/golden/09-run-start-pause-finish.spec.ts:7) is `test.fixme` even though the run recorder is built. Other run tests exist, but this named end-to-end journey provides no protection: for example, a saved run could fail to appear in History while this test remains green by being skipped. **Add:** replace the placeholder with a controlled GPS run that starts, pauses, resumes and finishes; assert the saved distance, pause behavior, and corresponding History detail.

This was a read-only source and test review. I did not run the app or test suites, inject failures, or verify the issues on a physical phone. I also excluded older findings whose current code shows fixes, including the between-sample run effort and the intake cardio preference.