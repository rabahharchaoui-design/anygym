The highest-risk findings are in workout saving and recovery. All six application findings below were reported earlier and are **STILL OPEN** in the current source. The test audit identifies six corresponding coverage weaknesses.

This was a targeted, read-only review of completed features, relevant prior reports, source, Vitest tests and Playwright tests—not an exhaustive reading of the entire repository or report archive. I did not run the suites: the normal Playwright workflow writes build and test artifacts, and the requested review was read-only. I did not verify the accessibility concern on a physical iPhone.

## Application findings

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [workoutFinish.ts:80](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:80) checks journals and held corrections, but does not reconcile submitted rows in the durable draft mirror. If another app context’s journal write fails, Finish can close the workout without that checked set.  
   **Exact fix:** Register submissions under the session lock. During Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse to finish while any are unresolved, and include the reconciled state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: A failed run-recovery read permits a new run.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats an unreadable store as though there were no run, and [start](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:284) permits a new one. An unfinished run that could not be recovered can have its recovery state put at risk.  
   **Exact fix:** Represent read failure separately from an empty result, show Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Recommendations can ignore saved restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32) checks whether profile and training reads are ready, but not whether they failed. A failed profile read is treated as empty preferences, so a saved “go easy on knees” restriction can be omitted from suggestions.  
   **Exact fix:** Withhold suggestions if either read has an error, show an error with Retry, and generate ideas only after both reads succeed.

4. **MAJOR — STILL OPEN: A failed time-budget save can start the full workout.**  
   [startBudget.ts:59](/Users/rabah/projects/anygym/src/screens/today/startBudget.ts:59) clears the selected budget before the trim commits; [startPreview.ts:26](/Users/rabah/projects/anygym/src/screens/today/startPreview.ts:26) suppresses a failure. Someone who selected a shorter session can receive the unshortened day without being told.  
   **Exact fix:** Consume the selection only after the trim commits, propagate the failure, and offer Retry or an explicit choice to start as planned.

5. **MAJOR — STILL OPEN: A late set write can replace the current rest timer.**  
   [useAfterSet.ts:40](/Users/rabah/projects/anygym/src/screens/workout/useAfterSet.ts:40) saves and displays rest state when each write completes. If exercise A’s write lands after B’s, A’s timer and completion message can replace B’s.  
   **Exact fix:** Assign a monotonic token when each set is submitted. Persist and show rest and completion UI only if the callback still belongs to the latest applicable submission.

6. **MAJOR — STILL OPEN, device confirmation needed: VoiceOver activation may not end or unlock a run.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) exposes hold handlers but no click activation path. **I’m not sure how the target iPhone’s VoiceOver activation interacts with these handlers**; if it sends a click, activation can do nothing, including on the locked screen where Unlock is the only control.  
   **Exact fix:** Provide an accessible activation path offering End or Unlock with Cancel while retaining the hold gesture. Verify both actions with VoiceOver on an iPhone.

## Test blind spots

7. **MAJOR — STILL OPEN: Known failures are reported as passing tests.**  
   [codex-tfa-up-next-read-errors.test.ts:29](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts:29) and [codex-tfa-delayed-set-ui.test.ts:36](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-delayed-set-ui.test.ts:36) use `it.fails`. The suite can stay green while a failed profile read produces suggestions or an older set replaces the latest rest timer.  
   **Exact test to add:** After fixing the behavior, convert these to normal tests. Reject the profile read when a knee restriction exists and assert that no suggestion appears until Retry succeeds; resolve B’s set write before A’s and assert that B’s timer remains visible and saved.

8. **MAJOR — STILL OPEN: The delayed-set test mocks away persistence.**  
   [codex-tfa-delayed-set-ui.test.ts:6](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-delayed-set-ui.test.ts:6) makes `afterPaint` immediate and mocks `saveRest`. A fix could keep the visible timer correct while persisting A’s older timer, which would return after a reload.  
   **Exact test to add:** Use deferred real set-write promises and the real rest store. Submit A then B, resolve B then A, reload, and assert B’s rest duration and start time remain both on screen and in storage.

9. **MAJOR — STILL OPEN: Run recovery coverage can be satisfied by a graceful save.**  
   [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29) dispatches `pagehide`, allowing a save immediately before restoration. It does not establish SPEC §13’s killed-mid-run behavior when no lifecycle event runs.  
   **Exact test to add:** Start a run in a persistent browser profile with deterministic GPS, wait for a confirmed periodic save, kill the browser process without `pagehide`, then relaunch offline. Assert that the saved route returns paused and that resuming records a gap without adding time away. Also check actual termination on an iPhone.

10. **MAJOR — STILL OPEN: The default Playwright run omits most tests on four matrix devices.**  
    [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54) restricts Android and the 320-pixel floor to tests tagged `@matrix`, unless `PW_FULL_MATRIX` is set. An untagged recovery flow can have an unreachable action at 320 pixels while the default run passes, contrary to SPEC §13.3’s matrix requirement.  
    **Exact test to add:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI. Add a discovery check comparing applicable test IDs across all seven projects, with explicit reviewed skips.

11. **MAJOR — STILL OPEN: The monkey test misses Run and does not send touch swipes.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) uses mouse events for swipes. A broken touch swipe between live-run pages can go undetected.  
    **Exact test to add:** Add seeded 90-second cases for Run setup and a live run across the device matrix. Send touch start/move/end using a supported driver, and assert that a swipe changes the live page or scroll position and that the run remains controllable without errors or a stuck state.

12. **MINOR — STILL OPEN: A UI completeness assertion repeats the production calculation.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) calls `exercisesForRegion` to build the expected list that the UI is checked against. If that function omits a valid primary quad exercise, both the UI and its expected result omit it.  
    **Exact test to add:** Supply an independently specified catalog fixture with primary, secondary, joined-label and unrelated muscles. Assert exact expected exercise IDs and ordering without calling `exercisesForRegion` to construct the expectation.