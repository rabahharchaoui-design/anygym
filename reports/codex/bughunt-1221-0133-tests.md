I found six issues in completed features that remain **STILL OPEN** from earlier Codex reports, followed by five test blind spots. The cross-context and update races are source-traced; I did not reproduce their timing on a phone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223). A Log tap marks the draft before its durable journal registration completes. If another context finishes in that interval, the workout can end without the set.  
   **Fix:** Register the submitted payload under the same cross-context session lock as Finish and check that the session is active while holding it. Keep the row visibly pending until registration succeeds. If Finish wins, preserve the input and tell the user it was not accepted; provide equivalent coordination where Web Locks are unavailable.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256). If the app closes after a submission reaches the journal but before the set commits, recovery retains its values as an ordinary unchecked row. The user is not told the earlier Log needs retrying, and the set remains absent from history.  
   **Fix:** Carry recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: An update takeover can block workout completion.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99). If a workout starts after an update is applied but before takeover checks activity, the new worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already happened, safely reload into the new version with the durable activity restored.

4. **MAJOR — STILL OPEN: Import can silently skip a different workout.**  
   [importKnown.ts:73](/Users/rabah/projects/anygym/src/lib/import/importKnown.ts:73). Two separate imports can contain different source exercise names that map to the same exercise and have identical sets. The fallback can treat the second as already imported on that evidence alone.  
   **Fix:** Hold this ambiguous match for user review rather than inferring session identity solely from the mapped exercise and sets.

5. **MAJOR — STILL OPEN: Stack increments are assumed without first-use confirmation.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [gyms.ts:65](/Users/rabah/projects/anygym/src/db/gyms.ts:65). A new stack uses the gym default while the question is closed. On a machine marked in 10 lb increments, a 5 lb default can offer and save a nonexistent 35 lb pin.  
   **Fix:** Require confirmation or entry of that machine’s increment before offering loggable pins, with the gym default presented as a suggestion.

6. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:33](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:33). An incomplete or invalid range is ignored in the gym-check flow, leaving the previous range saved. The picker can then offer weights from the old rack.  
   **Fix:** Clear the stored and remembered range when the fields become incomplete or invalid in both equipment-edit flows. Disable confirmation until a valid range is saved or dumbbells are removed.

**Test blind spots**

7. **MAJOR — STILL OPEN: Service-worker behavior is mocked away from the run and takeover tests.**  
   [verify-4.3.spec.ts:14](/Users/rabah/projects/anygym/tests/verify-4.3.spec.ts:14), [pwaTakeover-r10.test.ts:41](/Users/rabah/projects/anygym/src/lib/__tests__/pwaTakeover-r10.test.ts:41). The run UI tests block service workers, while takeover tests simulate activity and reload callbacks.  
   **Counterexample:** A workout starts between applying build B and its takeover check; build A’s deferred Finish chunk is removed. Both test groups can pass while Finish fails offline.  
   **Test to add:** Serve two real builds with service workers enabled. Hold takeover after applying B, start a workout on A, release takeover, go offline, and open Finish. Assert that the workout remains usable and its sets survive, in WebKit and Chromium.

8. **MAJOR — STILL OPEN: The required device matrix is incomplete by default.**  
   [playwright.config.ts:53](/Users/rabah/projects/anygym/playwright.config.ts:53), [history-7.1.spec.ts:14](/Users/rabah/projects/anygym/tests/history-7.1.spec.ts:14). Android and the 320-wide project run only `@matrix` tests by default, and History tests explicitly skip Chromium even under the full matrix. SPEC 13.3 requires every UI test on the matrix.  
   **Counterexample:** A Chromium-only History calendar touch or clipping failure can pass the regular suite.  
   **Test to add:** Run the History interactions on Pixel 7, Galaxy compact and small Android without the WebKit-only skip; assert calendar controls are visible, reachable and at least 48 × 48 CSS pixels. Require the full matrix at the test gate.

9. **MAJOR — STILL OPEN: The first-offline-demo regression is an expected failure.**  
   [codex-tfa-first-offline-demo.spec.ts:6](/Users/rabah/projects/anygym/tests/codex-tfa-first-offline-demo.spec.ts:6), [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172). Photos are excluded from precaching, and the test marks missing frames as an expected failure.  
   **Counterexample:** After a fresh first load, a user goes offline and opens an unvisited Quick exercise; its form frames can be unavailable while the suite accepts the failure.  
   **Test to add:** Fix the offline download, remove `test.fail`, then on a fresh install wait for download completion, go offline, open an unvisited Quick exercise, and assert both images have nonzero `naturalWidth` on every matrix device.

10. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.**  
    [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8), [line 70](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:70). It neither logs three sets and finishes nor measures onboarding time and taps as SPEC 13.3 requests.  
    **Counterexample:** A third-set or Finish regression can pass this walkthrough.  
    **Test to add:** Extend the fresh-install journey through three committed sets and Finish; assert the finished session and all three sets in History, record onboarding elapsed time and tap count, and check the stated targets.

11. **MINOR — STILL OPEN: A chart test uses the generated coordinates as its own oracle.**  
    [chartScale.test.ts:36](/Users/rabah/projects/anygym/src/lib/__tests__/chartScale.test.ts:36). It feeds coordinates from `chartGeometry` into `nearestPoint` and checks that each selects itself; it does not verify that dates were positioned correctly.  
    **Counterexample:** Workouts at days 0, 1 and 30 could be drawn equally spaced, yet each incorrectly placed dot would still select itself.  
    **Test to add:** Use fixed timestamps at days 0, 1 and 30 and independently assert that the middle point lies approximately **1/30** of the distance between the endpoints.

This was a targeted read-only review, not an exhaustive reading of the repository’s large report and test history. I checked recent reports and the cited paths against the current source. I did not run the suites because their normal workflows write artifacts and the filesystem is read-only; physical iPhone behavior remains unverified.