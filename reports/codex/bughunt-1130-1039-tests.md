The highest-risk findings concern workout and run data after a storage failure. All 12 findings below are **STILL OPEN** from earlier Codex reports and remain present in the source or tests reviewed.

This was a targeted, read-only review of completed functionality, not an exhaustive reading of every source file or historical report. I did not run the suites: the workspace is read-only and the project’s test workflows write build or test artifacts. Timing-dependent cases and VoiceOver behavior were not verified on a physical iPhone.

### Application findings

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks journals and held corrections, but does not reconcile submitted rows held only in the durable draft mirror. If a Log journal write fails in another app context, Finish can save the workout without the set the user submitted.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: A failed recovery read puts an unfinished run at risk.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a storage read error as an empty result and allows a new run. Its snapshot can overwrite recovery data for the earlier unfinished run.  
   **Exact fix:** Distinguish read failure from “no run,” show Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) compares different payloads only when draft and receipt revisions match. Separate contexts allocate revisions independently, so a lower-revision draft with values that never saved can be consumed by a higher-revision receipt.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and retryable corrections; restoring the backup returns the older values.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

5. **MAJOR — STILL OPEN: Two rapid checks can acknowledge only one write.**  
   [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns an in-flight exercise write’s promise even when the next claim has a different submission ID. Overlapping claims can therefore report success for one write. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each claim only after its own write commits.

6. **MAJOR — STILL OPEN: VoiceOver activation cannot end or unlock a run.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) and [useHold.ts:54](/Users/rabah/projects/anygym/src/hooks/useHold.ts:54) respond to sustained pointer or keyboard presses but have no click activation path. A normal VoiceOver double-tap cannot complete Hold to end or Hold to unlock; Unlock is the only control on the locked screen. This needs physical-device confirmation.  
   **Exact fix:** Add an accessible activation path that offers End or Unlock with Cancel, retain the hold gesture, and verify both controls with VoiceOver on an iPhone.

### Test blind spots

7. **MAJOR — STILL OPEN: Known data-loss regressions pass as expected failures.**  
   [codex-cross-tab-submission-evidence.test.ts:47](/Users/rabah/projects/anygym/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:47) and [codex-backup-arriving-correction.test.ts:28](/Users/rabah/projects/anygym/src/db/__tests__/codex-backup-arriving-correction.test.ts:28) use `it.fails`.  
   **Counterexample:** Recovery drops a different lower-revision draft, or export omits a correction arriving at the snapshot boundary, and the suite passes because failure is expected.  
   **Exact test:** After fixing the underlying defects, convert these to ordinary `it` tests. Assert that the conflicting draft survives reload, Finish refuses an unresolved submitted mirror, and a restored backup retains and retries the complete correction exactly once.

8. **MAJOR — STILL OPEN: Run-kill coverage allows a graceful save.**  
   [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29) dispatches `pagehide`, while [verify-4.3.spec.ts:397](/Users/rabah/projects/anygym/tests/verify-4.3.spec.ts:397) uses a normal reload. Neither proves the SPEC 13.3 case where the app is killed mid-run.  
   **Counterexample:** The periodic snapshot fails to restore after iOS kills the process without a lifecycle event, while both tests pass.  
   **Exact test:** Start a run in a persistent profile with deterministic positions, wait for a confirmed periodic save, kill the browser without `pagehide`, and relaunch offline. Assert the saved route returns paused and resume records a gap without counting time away. Also validate actual termination on an iPhone.

9. **MAJOR — STILL OPEN: The default Playwright run omits part of the SPEC 13 matrix.**  
   [playwright.config.ts:47](/Users/rabah/projects/anygym/playwright.config.ts:47) limits Android and the 320-wide project to tests tagged `@matrix` unless `PW_FULL_MATRIX` is set. SPEC 13.3 calls for every UI test on the matrix.  
   **Counterexample:** An untagged workout-recovery flow clips its primary action at 320 px while the default suite passes.  
   **Exact test:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI. Add a discovery check that compares applicable test IDs across all seven projects and audits explicit skips.

10. **MAJOR — STILL OPEN: The monkey test omits Run and its swipes use mouse events.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) implements swipes as mouse drags.  
    **Counterexample:** Touch swiping between live-run pages breaks while the existing monkey suite passes.  
    **Exact test:** Add seeded 90-second cases for Run setup and a live run with simulated GPS on each matrix device. Send touch start, move and end through an engine-supported driver; verify a gesture changes the page or scroll position, then unlock, pause and end through the UI without console errors or stuck controls.

11. **MAJOR — STILL OPEN: The migration fixture derives its schema from production.**  
    [08-app-update-keeps-data.spec.ts:5](/Users/rabah/projects/anygym/tests/golden/08-app-update-keeps-data.spec.ts:5) imports the current historical schema definitions to construct its previous database.  
    **Counterexample:** A historical definition changes alongside a migration, changing the fixture too, and the test misses a failure to open an actual older database.  
    **Exact test:** Use an independently frozen previous-release database fixture or schema with representative records. Open it with the current build and assert sessions, sets and loads survive and the new store works; do not derive the fixture from current `schema.ts`.

12. **MINOR — STILL OPEN: The muscle-list completeness assertion repeats the implementation.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) calls production `exercisesForRegion` to calculate the expected list.  
    **Counterexample:** The function accidentally excludes a valid primary quad exercise; both the UI and expected list omit it, so the completeness assertion passes.  
    **Exact test:** Use an independently specified catalog fixture containing primary, secondary, joined-label and unrelated muscles. Assert exact expected IDs and order without calling `exercisesForRegion` to construct the expectation.