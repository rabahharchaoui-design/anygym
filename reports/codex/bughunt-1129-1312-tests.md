The highest-risk issues are in workout and run recovery after storage failures. The six application findings below were reported earlier and are **STILL OPEN** in the current source. Several require overlapping app contexts, a failed write, or both; I did not reproduce those timing cases on a physical iPhone.

This was a targeted, read-only review of completed features and relevant tests, not an exhaustive audit of every source file or historical report. I did not run the test suites: the workspace is read-only, and the project’s status helper itself could not write its log. No files were edited.

## Application findings

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but not submitted rows held only in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without the set the user submitted.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts with commit and cancellation receipts, refuse unresolved submissions, and include that state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: A failed recovery read can jeopardize an unfinished run.**  
   [runEngine.ts:249](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:249) treats a storage read error as if there were no run. Starting a new run then overwrites the shared snapshot in [runs.ts:37](/Users/rabah/projects/anygym/src/db/runs.ts:37), putting the earlier route at risk.  
   **Exact fix:** Distinguish a read failure from an empty result, offer Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) compares different payloads only when draft and receipt revisions match. Because separate contexts allocate revisions independently, a lower-revision draft containing values that never saved can be consumed by a higher-revision receipt.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: Two rapid checks can acknowledge only one write.**  
   [useLogRow.ts:55](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:55) claims a row before its deferred write starts; [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns an existing exercise write’s promise even for a different submission ID. Two overlapping claims can therefore report success for one write. An earlier review reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each only after its own write commits.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before reading the database snapshot. A failed edit retained between those reads can be absent from both the exported set and the retryable corrections; restoring returns older values.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals, and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

6. **MAJOR — STILL OPEN: A removed draft can reappear with old values.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194) can reinsert a clean cached draft when its durable slot is absent. With localStorage unavailable, a draft removed by another context can return as a pending row and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including an absent slot; refresh memory from the committed merge.

## Test blind spots

7. **MAJOR — STILL OPEN: Known data-loss regressions are expected to fail.**  
   [codex-cross-tab-submission-evidence.test.ts:47](/Users/rabah/projects/anygym/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:47) and [codex-backup-arriving-correction.test.ts:28](/Users/rabah/projects/anygym/src/db/__tests__/codex-backup-arriving-correction.test.ts:28) use `it.fails`.  
   **Counterexample:** Recovery drops a different lower-revision draft, or export omits a correction arriving at the snapshot boundary, and Vitest passes because the assertion fails as expected.  
   **Exact test:** After the fixes, convert these to ordinary `it` tests. Assert that the conflicting draft survives reload, Finish refuses an unresolved submitted mirror, and a restored backup retains and retries the complete correction exactly once.

8. **MAJOR — STILL OPEN: Run kill coverage permits a graceful save.**  
   The Vitest test dispatches `pagehide` in [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29); the Playwright test uses a normal reload in [verify-4.3.spec.ts:397](/Users/rabah/projects/anygym/tests/verify-4.3.spec.ts:397).  
   **Counterexample:** iOS kills the process without a lifecycle event and the periodically saved route fails to recover, while both tests pass.  
   **Exact test:** In a persistent browser profile, start a run with deterministic positions, wait for a confirmed periodic autosave, kill the browser process without `pagehide`, then relaunch offline. Assert that the saved route returns paused and resuming records a gap without counting time away. Also inject a recovery read failure and assert Start remains unavailable until Retry succeeds. Validate actual termination separately on an iPhone.

9. **MAJOR — STILL OPEN: Default Playwright coverage omits part of the SPEC 13 matrix.**  
   [playwright.config.ts:47](/Users/rabah/projects/anygym/playwright.config.ts:47) limits Android and the 320-wide project to `@matrix` tests unless `PW_FULL_MATRIX` is set.  
   **Counterexample:** An untagged workout recovery flow clips its primary action at 320 px while the default suite passes. SPEC 13.3 calls for every UI test on the matrix.  
   **Exact test:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI. Add a discovery check comparing applicable test IDs across all seven projects and audit explicit skips.

10. **MAJOR — STILL OPEN: Monkey coverage omits Run and uses mouse drags for swipes.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) sends mouse events for swipes.  
    **Counterexample:** Touch swiping between live-run pages breaks while the existing monkey suite passes.  
    **Exact test:** Add seeded 90-second cases for Run start and a live run with simulated GPS on each matrix device. Send touch start, move, and end through an engine-supported driver; assert a gesture changes the page or scroll position, then unlock, pause, and end through the UI without console errors.

11. **MAJOR — STILL OPEN: The migration fixture derives its schema from production.**  
    [08-app-update-keeps-data.spec.ts:5](/Users/rabah/projects/anygym/tests/golden/08-app-update-keeps-data.spec.ts:5) imports current schema definitions to construct the supposed previous database.  
    **Counterexample:** A historical definition changes alongside a migration, changing the fixture too, so the test misses a failure to open an actual older database.  
    **Exact test:** Check in an independently frozen previous-release database fixture or schema with representative records. Open it with the current build and assert sessions, sets, and loads survive and the new store works; do not derive the fixture from current `schema.ts`.

12. **MINOR — STILL OPEN: Muscle-list completeness repeats the implementation.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) calls the production `exercisesForRegion` function to calculate the expected list.  
    **Counterexample:** That function accidentally excludes a valid primary quad exercise; both the UI and expected list omit it, so the completeness assertion passes.  
    **Exact test:** Use an independently specified catalog fixture containing primary, secondary, joined-label, and unrelated muscles. Assert the exact expected IDs and order without calling `exercisesForRegion` to build the expectation.