The highest-risk issues I found involve preserving workout or run data after a storage failure. The application findings below were reported earlier and are **still open** in the code reviewed. The accessibility finding needs confirmation on a physical iPhone.

### Application findings

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks journals and held corrections, but does not reconcile submitted rows that survived only in the durable draft mirror. If a Log journal write fails in another app context, Finish can save the workout without that submitted set.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse to finish while any submission is unresolved, and include that state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: A failed recovery read can put an unfinished run at risk.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a storage read error as “nothing to bring back” and allows a new run to start. The new run’s snapshot can overwrite recovery data for the unfinished run.  
   **Exact fix:** Distinguish a failed read from an empty result, show a Retry action, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) compares different payloads only when their revisions match. Two contexts can allocate revisions independently, so a receipt with a higher revision can consume a different draft whose values never saved.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:89](/Users/rabah/projects/anygym/src/db/backup.ts:89) reads held corrections before the database snapshot. A failed edit retained between those reads can be missing from both the exported set and its retryable corrections, so restoring the backup brings back older values.  
   **Exact fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

5. **MAJOR — STILL OPEN: Discard and Undo can lose a failed submission.**  
   [discard.ts:11](/Users/rabah/projects/anygym/src/db/discard.ts:11) does not check a submission retained only in the draft mirror. [discardWorkout.ts:21](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:21) restores the session and drafts separately and reports Undo success without waiting for a durable draft write. A failed write followed by app termination can leave the restored workout without the user’s input.  
   **Exact fix:** Refuse Discard while submissions or corrections are unresolved. Restore the session, counter and drafts in one transaction, and report Undo success only after it commits.

6. **MAJOR — STILL OPEN, reachability uncertain: Rapid checks can acknowledge a set without writing it.**  
   [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns the existing in-flight promise even when a second claim has a different submission ID. The second claim can therefore receive success without its own write. An earlier audit reproduced the queue interleaving; I’m not sure normal phone taps can reach the required timing.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each claim only after its own write commits.

7. **MAJOR — STILL OPEN, needs device confirmation: VoiceOver activation may be unable to end or unlock a run.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) binds a sustained pointer or keyboard press, with no click activation path. A VoiceOver double-tap may therefore do nothing; Unlock is the only control on the locked screen.  
   **Exact fix:** Provide an accessible activation path that offers End or Unlock with Cancel, retain the hold gesture, and verify both controls with VoiceOver on an iPhone.

### Test blind spots

8. **MAJOR — STILL OPEN: Known data-loss failures are expected to fail.**  
   [codex-cross-tab-submission-evidence.test.ts:47](/Users/rabah/projects/anygym/src/db/__tests__/codex-cross-tab-submission-evidence.test.ts:47), [codex-backup-arriving-correction.test.ts:28](/Users/rabah/projects/anygym/src/db/__tests__/codex-backup-arriving-correction.test.ts:28) and [codex-tf-saving-sv3.test.ts:42](/Users/rabah/projects/anygym/src/db/__tests__/codex-tf-saving-sv3.test.ts:42) use `it.fails`.  
   **Counterexample:** A different lower-revision draft is dropped on recovery, or an arriving correction is omitted from a backup, and the suite still passes because failure is expected.  
   **Exact test:** After fixing the defects, make these ordinary passing tests. Assert that the conflicting draft survives reload, Finish and Discard refuse unresolved submissions, and a restored backup retains and retries the correction exactly once.

9. **MAJOR — STILL OPEN: Run-kill coverage allows a graceful save.**  
   The mocked phone test dispatches `pagehide` in [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29); it does not exercise a process killed without a lifecycle event.  
   **Counterexample:** The periodic snapshot fails to restore after iOS kills the app, while the test passes because `pagehide` saved it first.  
   **Exact test:** Start a run in a persistent browser profile with deterministic positions, wait for a confirmed periodic save, kill the browser without `pagehide`, and relaunch offline. Assert that the saved route returns paused and that Resume records a gap without counting time away. Also check actual termination on an iPhone.

10. **MAJOR — STILL OPEN: The default UI suite omits part of the SPEC 13 device matrix.**  
    [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54) limits Android and the 320-wide project to `@matrix` tests unless `PW_FULL_MATRIX` is set. SPEC 13.3 requires every UI test on the matrix.  
    **Counterexample:** An untagged workout-recovery flow clips its primary action at 320 px while the default suite passes.  
    **Exact test:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI, and add a discovery check comparing applicable test IDs across all seven projects, with explicit skips reviewed.

11. **MAJOR — STILL OPEN: The monkey test omits Run and sends mouse swipes.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) sends mouse drags for swipes.  
    **Counterexample:** Touch swiping between live-run pages breaks while the monkey suite passes.  
    **Exact test:** Add seeded 90-second cases for Run setup and a live run with simulated GPS on each matrix device. Send touch start, move and end through a supported driver; assert that a swipe changes the page or scroll position, then verify the run remains controllable without console errors or stuck controls.

12. **MINOR — STILL OPEN: The muscle-list completeness assertion repeats production logic.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) calls `exercisesForRegion` to calculate the expected list, then compares the UI with that result.  
    **Counterexample:** The function accidentally excludes a valid primary quad exercise; both the UI and expected list omit it, so the completeness assertion passes.  
    **Exact test:** Use an independently specified catalog fixture with primary, secondary, joined-label and unrelated muscles. Assert exact expected IDs and order without calling `exercisesForRegion` to construct the expectation.

This was a targeted, read-only review of completed functionality and relevant earlier reports, not an exhaustive reading of every source file or historical report. I did not run Vitest or Playwright because their workflows write artifacts in this read-only environment. Physical-device behavior and the timing-dependent cases remain unverified in this review.