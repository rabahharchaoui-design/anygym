The highest-risk issues I confirmed are in run recovery, workout data recovery, and recommendations after a storage error. All application findings below were reported earlier and are **STILL OPEN** in the current source.

This was a targeted, read-only review of completed PLAN items, prior reports, source, Vitest tests, and Playwright tests. It was not an exhaustive reading of every historical report or all 792 test files. I did not run the suites because their normal workflows write artifacts; these findings are based on inspection, not device reproduction.

1. **MAJOR — STILL OPEN: A failed recovery read permits a new run.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats an unreadable store as no saved run, and [Start](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:284) then permits a new one. An unfinished run that could not be recovered can have its recovery state put at risk.  
   **Fix:** Distinguish a failed read from an empty result, show Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

2. **MAJOR — STILL OPEN: Recovery can discard an unsaved set correction.**  
   [setTable.ts:176](/Users/rabah/projects/anygym/src/lib/setTable.ts:176) detects a different payload only when the draft and receipt revisions match. Two app contexts can independently allocate revisions: a receipt with a higher revision can consume a different, lower-revision draft whose weight or reps never saved.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

3. **MAJOR — STILL OPEN: Backup can omit a retained correction.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) reads held corrections before the database snapshot. A failed correction retained between those reads can be absent from both the exported set and the retryable corrections; restoring the backup returns the older weight.  
   **Fix:** Capture durable held corrections in the same snapshot transaction as sets, journals, and supersession receipts. Coordinate fallback capture and mutation registration under the session lock.

4. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32) checks `ready` but not `error`; failed reads can become empty preferences or history. A saved “go easy on knees” restriction may therefore be omitted from a recommendation.  
   **Fix:** Withhold recommendations if either read fails, show an error with Retry, and generate ideas only after both reads succeed.

5. **MAJOR — STILL OPEN: A failed time-budget save can start the full workout.**  
   [startBudget.ts:59](/Users/rabah/projects/anygym/src/screens/today/startBudget.ts:59) clears the selected budget before the trim commits; [startPreview.ts:26](/Users/rabah/projects/anygym/src/screens/today/startPreview.ts:26) suppresses the error. Someone who selected a shorter session can receive the unshortened day without being told.  
   **Fix:** Consume the selection only after the trim commits, propagate the failure, and offer Retry or an explicit choice to start as planned.

6. **MAJOR — STILL OPEN: A late set save can replace the current rest timer.**  
   [useAfterSet.ts:40](/Users/rabah/projects/anygym/src/screens/workout/useAfterSet.ts:40) saves and displays rest when each write’s callback arrives. If exercise A’s write lands after B’s, A’s timer and completion message can replace B’s.  
   **Fix:** Assign a monotonic token at submission and update and persist rest and completion UI only when the callback still belongs to the latest applicable submission.

7. **MAJOR — STILL OPEN: Clearing a dumbbell range leaves the old rack available.**  
   [GymEquipment.tsx:55](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:55) ignores the undefined value emitted when a range field is cleared. The old range remains saved, so the workout picker can continue offering weights after the user removed the range.  
   **Fix:** Pass an explicit `null` to `setGymEquipment` when the range is cleared, and keep the picker unavailable until a valid range is saved.

8. **MAJOR — STILL OPEN, test blind spot: Expected failures keep known defects green.**  
   [codex-tfa-up-next-read-errors.test.ts:29](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts:29) and [codex-tfa-delayed-set-ui.test.ts:36](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-delayed-set-ui.test.ts:36) use `it.fails`, so the unsafe recommendation and late-timer failures above count as passing tests. The timer test also calls callbacks directly and mocks persistence, so it does not exercise actual delayed writes.  
   **Test to add:** After fixing both paths, remove `it.fails`. Reject the profile read with a saved knee restriction and assert no recommendation appears until Retry succeeds. Separately defer two real set-write promises, resolve B before A, and assert B’s timer remains both visible and persisted.

9. **MAJOR — STILL OPEN, test blind spot: Run-kill coverage can pass through a graceful save.**  
   [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29) dispatches `pagehide` and waits for saving before recreating the app. A real termination without that event can lose the latest recoverable run while this test passes.  
   **Test to add:** Start a run in a persistent browser profile with deterministic GPS, wait for a confirmed periodic save, kill the browser process without `pagehide`, and relaunch offline. Assert the saved route restores paused and that resuming records a gap without adding time away. Also verify termination on a physical iPhone.

10. **MAJOR — STILL OPEN, test blind spot: Most UI tests do not run on the complete device matrix by default.**  
    [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54) restricts Android and the 320-pixel project to `@matrix` tests unless `PW_FULL_MATRIX` is set. An untagged recovery flow can have a clipped action at 320 pixels while the default suite passes, contrary to SPEC 13.3.  
    **Test to add:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI, and add a discovery check comparing applicable test IDs across all seven projects, with explicit reviewed skips.

11. **MAJOR — STILL OPEN, missing SPEC 13 test: The monkey test omits Run and its swipes are mouse drags.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) uses mouse events for swipes. A broken touch swipe between live-run pages can go undetected.  
    **Test to add:** Add seeded 90-second Run setup and live-run cases on the device matrix. Send touch start, move, and end events through a supported driver; assert a swipe changes page or scroll position and the run remains controllable without errors or a stuck state.

12. **MINOR — STILL OPEN, test blind spot: A completeness assertion repeats the production calculation.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) uses `exercisesForRegion` to build the expected UI list. If that function excludes a valid primary quad exercise, both the UI and expected list omit it and the comparison passes.  
    **Test to add:** Supply an independently specified catalog fixture containing primary, secondary, joined-label, and unrelated muscles. Assert the exact expected exercise IDs and ordering without calling `exercisesForRegion` to construct the expectation.