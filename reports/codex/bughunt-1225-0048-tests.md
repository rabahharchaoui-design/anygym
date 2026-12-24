STATUS: HANDLED by Claude Dec 25 2:17 AM: known items, none new: 1 and 3 are product calls FOR G; 2 (a gym unit change replaces the dumbbell rack with a preset) is on the FOR G list since Dec 1 (equipment.ts:80-88); 4 is fixed for the wheel and rack fields; 5, 7 and 9 are logged for the 7.5 final gate; 6 was answered by runEngine-finish-gap-tf1.test.ts (Dec 24); 8 is the owner's decision 15.
I found four product issues that remain open and five test blind spots. These are **source-traced findings**, not device reproductions. I reviewed relevant earlier reports and excluded the gym-check range and plan “each side” findings because the current source contains fixes.

1. **MAJOR — STILL OPEN: Machine settings can carry over to a different physical machine.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Machine answers are keyed by exercise, not by physical machine. Two leg presses used for the same exercise can therefore share a starting resistance or side count even when they differ. A cable exercise can also inherit an old shared cable answer without confirmation. The resulting displayed and saved weight can be wrong.  
   **Fix:** Give each physical machine a stable ID within its gym, let the user select it, save its settings and the machine ID with the load, and ask before applying a shared legacy answer.

2. **MAJOR — STILL OPEN: Changing a gym’s unit replaces its confirmed dumbbell rack with a preset.**  
   [equipment.ts:93](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Changing an edited full gym from lb to kg replaces its rack with the preset 2–50 kg range. The picker can then offer weights the gym may not have.  
   **Fix:** Mark the rack as needing confirmation after a unit change and prevent rack-based selection until the user enters or confirms the new range.

3. **MAJOR — STILL OPEN: An unseen Quick exercise’s demo can be unavailable offline.**  
   [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan and its substitutions. Someone who goes offline before opening a Quick exercise outside that set can lose its demo, contrary to the offline-first requirement.  
   **Fix:** Download eligible demo frames for offline use, including Quick exercises, and expose completion and retry status. The earlier report notes that the download policy awaits G’s decision.

4. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96)  
   A legacy rack can contain a real 3.125 lb dumbbell. Although the rack formatter preserves that value, set wording and last-time cells can display **3.1 lb**.  
   **Fix:** Use exact rack-weight formatting for stored dumbbell weights in set, history and record displays; reserve rounded formatting for values known to be approximate.

5. **MAJOR — STILL OPEN, test blind spot: The offline test preloads screens before disconnecting.**  
   [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24)  
   The helper imports screen chunks online before the test switches offline. **Counterexample:** A required chunk is missing from the service-worker precache, but the helper’s online import makes it available to the subsequent flow. This is a coverage risk; I have not established that a chunk is missing.  
   **Test to add:** On a fresh install, wait for service-worker control, disconnect without importing screens through the helper, reload, open previously unvisited tabs and the logger, then save and verify a set.

6. **MAJOR — STILL OPEN, test blind spot: A run-finish assertion partly repeats the implementation.**  
   [live-4.3.test.ts:211](/Users/rabah/projects/anygym/src/lib/run/__tests__/live-4.3.test.ts:211) compares `finishRun` with `liveRow`. **Counterexample:** Both functions omit the same route break, so their equality still passes. Other tests cover gaps, but this equality does not independently establish persistence of a finished run’s gap.  
   **Test to add:** Feed a track with a known unbridged gap, finish and restore it through the database, and assert literal break endpoints, distance and dashed route segments without building expected values with `liveRow`.

7. **MAJOR — STILL OPEN, test blind spot: The fresh-user walkthrough ends after one set.**  
   [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8)  
   **Counterexample:** The first set saves, but a later set or Finish loses data; this walkthrough remains green. It also does not measure SPEC 13.3’s onboarding time and tap targets.  
   **Test to add:** Start with an empty database, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History, and measure onboarding duration and taps to log a set when the suggested weight is correct.

8. **MAJOR — STILL OPEN, test blind spot: The default device matrix omits many UI tests on four projects.**  
   [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50) limits Android and the 320-wide project to `@matrix` tests unless `PW_FULL_MATRIX` is set. **Counterexample:** An untagged settings test passes on iPhone while its primary action is clipped on Small Android.  
   **Test to add:** Run every applicable UI spec on all seven projects at the required gate, and add a Playwright test-listing check that fails if an ordinary UI spec is absent from a matrix project.

9. **MINOR — STILL OPEN, test blind spot: Monkey “swipes” use a mouse, and Run is absent.**  
   [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
   **Counterexample:** A `touch-action` regression prevents finger scrolling, or a Run overlay traps touches, while the existing monkey cases pass.  
   **Test to add:** Send touch gestures on supported browsers and first prove a known scroll area moves. Add seeded 90-second Run setup and live-run cases with controlled GPS; afterward assert that controls and navigation respond and the error collector is empty.

I did not run Vitest or Playwright: their configured workflows write artifacts, and this environment is read-only. This was a targeted review of completed functionality, relevant tests and prior reports, not an exhaustive reading of every source file or archived report. No files were edited.