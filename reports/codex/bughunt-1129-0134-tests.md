The highest-risk findings concern workout data that can be omitted or changed during recovery, and a failed run recovery that can put an unfinished route at risk. All 12 findings below were reported previously and remain **STILL OPEN** on inspection of the current source.

This was a targeted, read-only review of completed features, earlier reports, and relevant Vitest and Playwright tests—not an exhaustive review of every source file or historical report. I did not run the suites or reproduce the failure-injection cases in this session. Several defects depend on a storage failure, overlapping app contexts, or both; physical iPhone behavior remains unverified.

## Application findings

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but does not reconcile submitted rows held only in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without the set the user submitted.  
   **Fix:** Register submissions under the session lock. During Finish, reconcile submitted durable drafts against commit and cancellation receipts, refuse unresolved submissions, and include that state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: A failed recovery read can jeopardize an unfinished run.**  
   [runEngine.ts:249](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:249) treats a storage read error as no run to restore. A new run can then overwrite the shared snapshot in [runs.ts:37](/Users/rabah/projects/anygym/src/db/runs.ts:37), compromising recovery of the earlier route.  
   **Fix:** Distinguish a read error from an empty result, offer Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Retry can save a different weight from the one shown.**  
   [useExerciseRows.ts:72](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:72) rebuilds the displayed row using current equipment settings, while [useLogRow.ts:69](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:69) retries the stored draft. An earlier review reproduced **125 lb displayed after a bar change while Retry saved 135 lb**.  
   **Fix:** Display and retry the same canonical submitted load, including its equipment snapshot. Replace both only after the user confirms a correction.

4. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) checks for a different payload only when draft and receipt revisions match. Separate contexts allocate revisions independently, so a lower-revision draft containing values that never saved can be discarded against a higher-revision receipt.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN, timing-dependent: Rapid checks can acknowledge an unwritten set.**  
   [useLogRow.ts:55](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:55) claims a row before its deferred write begins; [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns an existing exercise write’s promise even for a different submission ID. Two overlapping claims can therefore report success for one write. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each only after its own write commits.

6. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns older values.  
   **Fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

## Test blind spots

7. **MAJOR — STILL OPEN: Known data-loss regressions are expected to fail.**  
   [codex-cross-tab-submission-evidence.test.ts:47](/Users/rabah/projects/anygym/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:47) and [codex-backup-arriving-correction.test.ts:28](/Users/rabah/projects/anygym/src/db/__tests__/codex-backup-arriving-correction.test.ts:28) use `it.fails`. **Counterexample:** recovery drops a different lower-revision draft, or export omits a correction arriving at the snapshot boundary, and Vitest reports success because the assertion failed as expected.  
   **Test to add:** After fixing the defects, convert these cases to ordinary `it` tests. Assert the conflicting draft survives reload, Finish refuses an unresolved submitted mirror, and a restored backup retains and retries the full correction exactly once.

8. **MAJOR — STILL OPEN: Run kill coverage allows a graceful save.**  
   The Vitest test dispatches `pagehide` and waits in [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29); the Playwright test uses a normal reload in [verify-4.3.spec.ts:390](/Users/rabah/projects/anygym/tests/verify-4.3.spec.ts:390). **Counterexample:** iOS kills the process without a lifecycle event and the saved route fails to recover, while both tests pass.  
   **Test to add:** In a persistent browser profile, start a run with deterministic positions, wait for a confirmed periodic autosave, kill the browser process without `pagehide`, and relaunch offline. Assert the saved route returns paused and resuming records a gap without counting time away. Separately inject a recovery read failure and assert Start stays unavailable until Retry succeeds. A physical iPhone kill test is still needed.

9. **MAJOR — STILL OPEN: Default Playwright coverage omits part of the required matrix.**  
   [playwright.config.ts:47](/Users/rabah/projects/anygym/playwright.config.ts:47) limits Android and the 320-wide project to `@matrix` tests unless `PW_FULL_MATRIX` is set. **Counterexample:** an untagged workout recovery flow clips its primary action at 320 px while the default suite passes. SPEC 13.3 calls for every UI test on the matrix.  
   **Test to add:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI. Add a discovery check comparing applicable test IDs across all seven projects and audit explicit skips.

10. **MAJOR — STILL OPEN: Monkey coverage omits Run and uses mouse drags for swipes.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) generates mouse events for swipes. **Counterexample:** touch swiping between live-run pages breaks, but the existing monkey suite passes.  
    **Test to add:** Run seeded 90-second cases on Run start and a live run with simulated GPS on each matrix device. Use touch start, move and end through an engine-supported driver; verify a gesture changes the page or scroll position, then unlock, pause and end through the UI without console errors.

11. **MAJOR — STILL OPEN: The migration fixture derives its schema from production.**  
    [08-app-update-keeps-data.spec.ts:5](/Users/rabah/projects/anygym/tests/golden/08-app-update-keeps-data.spec.ts:5) imports current schema definitions to construct the supposed previous database. **Counterexample:** a historical definition changes alongside a migration, changing the fixture too, so the test misses a failure to open an actual older database.  
    **Test to add:** Check in an independently frozen previous-release database fixture or schema with representative records. Open it with the current build and assert sessions, sets and loads survive and the new store works; do not derive the fixture from current `schema.ts`.

12. **MINOR — STILL OPEN: Muscle-list completeness repeats the implementation.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) uses the production `exercisesForRegion` function to calculate the expected list. **Counterexample:** that function accidentally excludes a valid primary quad exercise; both the UI and expected list omit it, so the test passes.  
    **Test to add:** Use a small, independently specified catalog fixture containing primary, secondary, joined-label and unrelated muscles. Assert the exact expected IDs and ordering without calling `exercisesForRegion` to build the expectation.