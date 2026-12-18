I found five significant issues in completed features, all **STILL OPEN** from earlier Codex reports, plus four test blind spots. The saving and update races are source-traced; I did not reproduce their timing on an iPhone.

1. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app closes after a submission reaches the journal but before the set commits, recovery keeps the entered values but shows an ordinary unchecked row. The user can believe the earlier tap saved the set, though it will be absent unless retried.  
   **Exact fix:** Carry the recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after the write commits or the user cancels it.

2. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the draft before its journal registration completes. If another app context finishes the workout in that interval, Finish can save without the set; the delayed Log then encounters a finished workout.  
   **Exact fix:** Register the submitted payload under the same cross-context session lock as Finish, checking that the workout is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, preserve the values and tell the user the set was not accepted. Provide coordination when Web Locks is unavailable too.

3. **MAJOR — STILL OPEN: An update takeover can block workout completion.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:100](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:100)  
   If a workout starts after an update is applied but before the takeover callback checks activity, the new worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, provide a safe reload into the new version with durable activity state restored.

4. **MAJOR — STILL OPEN: Stack increments are assumed without first-use confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   A new stack uses the gym default while the question is closed. On a machine marked in 10 lb increments, the picker can offer and save a 35 lb pin that does not exist.  
   **Exact fix:** Require the user to confirm or enter the machine’s increment before offering loggable pins; present the gym default as a suggestion.

5. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33)  
   An incomplete or invalid range is ignored, leaving the old range saved. “Looks right” can remain enabled, and the picker can offer weights from the previous rack.  
   **Exact fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

**Test blind spots**

6. **MAJOR — Update and active-run tests mock away the service-worker interaction.**  
   [verify-4.3.spec.ts:14](/Users/rabah/projects/anygym/tests/verify-4.3.spec.ts:14), [pwaTakeover-r10.test.ts:41](/Users/rabah/projects/anygym/src/lib/__tests__/pwaTakeover-r10.test.ts:41)  
   The run UI tests block service workers; takeover tests exercise callbacks with simulated activity. Neither proves that an actual new worker retains the old lazy chunks during the start/takeover race.  
   **Counterexample:** Start a workout immediately after the update is applied but before takeover checks activity, then open Finish offline; its old chunk can be missing.  
   **Test to add:** A Playwright test serving two real builds with service workers enabled: hold takeover after applying build B, start a workout on build A, release takeover, go offline, and navigate to Finish. Assert the workout remains usable and its sets survive. Run it on WebKit and Chromium.

7. **MAJOR — The default Playwright configuration does not run every UI test on the required matrix.**  
   [playwright.config.ts:12](/Users/rabah/projects/anygym/playwright.config.ts:12), [playwright.config.ts:53](/Users/rabah/projects/anygym/playwright.config.ts:53)  
   Android and the 320 floor run only tests tagged `@matrix` unless `PW_FULL_MATRIX=1`; the History tests additionally skip Chromium explicitly at [history-7.1.spec.ts:14](/Users/rabah/projects/anygym/tests/history-7.1.spec.ts:14). SPEC 13.3 requires every UI test on the matrix.  
   **Counterexample:** A Chromium-only History calendar clipping or touch failure can pass the regular suite.  
   **Test to add:** Run the History interactions on Pixel 7, Galaxy compact and small Android without the WebKit-only skip; assert every calendar cell is reachable, visible and at least 48 × 48 CSS pixels. Make the full matrix the required CI run.

8. **MINOR — The chart geometry test uses the implementation as its own oracle.**  
   [chartScale.test.ts:36](/Users/rabah/projects/anygym/src/lib/__tests__/chartScale.test.ts:36)  
   It feeds coordinates produced by `chartGeometry` straight into `nearestPoint` and checks that each selects itself. A geometry error that positions all dates incorrectly can still pass.  
   **Counterexample:** Three workouts one, two and thirty days apart are drawn equally spaced; each incorrectly drawn dot still selects itself.  
   **Test to add:** With fixed timestamps at day 0, day 1 and day 30, independently calculate the expected relative x positions from elapsed time and assert the middle point is approximately 1/30 of the way between the endpoints. Keep the existing user-facing tap tests as well.

9. **MINOR — The required 90-second monkey coverage omits Run.**  
   [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
   The screen list covers seven workout and navigation screens but has no Run start or live-run entry, despite SPEC 13.3 requiring a monkey test on each main screen.  
   **Counterexample:** Rapid swipes and taps on the live map leave a sheet or lock state stuck, while the existing monkey suite remains green.  
   **Test to add:** Add seeded 90-second Run start and live-run cases, with synthetic GPS, and assert no console errors, that any sheet can be dismissed, and that the run can still be paused and ended. Run them across the required matrix.

This is a scoped source and test review, not proof that other completed features are defect-free. I did not edit files or run the test suite: the repository’s normal test workflows write artifacts, while this session was restricted to read-only filesystem access. Physical iPhone behavior remains unverified.