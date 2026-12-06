I found 12 previously reported issues that remain open in the source reviewed. The first seven are tracked as SV1–SV4 in PLAN.md. Several require a storage failure or overlapping app contexts.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:80](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:80) checks the journal and held corrections, but does not reconcile submitted rows held only in the durable draft mirror. If a journal write fails in another context, Finish can close the workout without that set.  
   **Fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Undo snapshot.

2. **MAJOR — STILL OPEN: Two rapid checks can acknowledge only one set.**  
   [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns the existing exercise write’s promise to a second submission, even if it has a different ID. The second row can therefore appear successful without its own write. An earlier report reproduced the queue interleaving; **I’m not sure ordinary iPhone taps can reach the required timing**.  
   **Fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each only after its own write commits.

3. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) compares different payloads only at equal revisions. Separate contexts can allocate revisions independently, so a higher-revision receipt can consume a different draft that never saved.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: Discard followed by Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10) can treat a workout as empty when a failed submission exists only as a draft. [discardWorkout.ts:21](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:21) restores the session separately from the drafts and reports success without waiting for their durable write. A subsequent app termination can leave the restored workout without that input.  
   **Fix:** Refuse Discard while submissions or corrections are unresolved. Restore the session, counter, drafts and associated live state in one transaction, and report Undo success only after it commits.

5. **MAJOR — STILL OPEN: A removed draft can return.**  
   [drafts.ts:210](/Users/rabah/projects/anygym/src/lib/drafts.ts:210) can reinsert a clean cached draft whose durable slot is absent. With localStorage unavailable, a row removed in another context can reappear with old weight and reps and be logged again.  
   **Fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the durable state, including an absent slot, and memory must be refreshed from the committed merge.

6. **MAJOR — STILL OPEN: A stale “Keep deleted” can remove a corrected set.**  
   [tombstones.ts:141](/Users/rabah/projects/anygym/src/db/tombstones.ts:141) can delete a set restored in another context after it has been edited, because the edit leaves the old restoration provenance intact.  
   **Fix:** Invalidate restoration provenance transactionally on edits and type changes, and reject stale cancellation when the restored set has changed or has pending corrections.

7. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns the older values.  
   **Fix:** Read durable held corrections in the same snapshot transaction as sets, journals and receipts. Coordinate fallback capture with mutation registration under the session lock.

8. **MAJOR — STILL OPEN: Starting a run can put an unfinished run at risk.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a recovery read error as no run, and [runEngine.ts:284](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:284) does not itself prevent Start while restoration is pending. A new run can replace the shared recovery snapshot, leaving the earlier run unrecoverable as it was.  
   **Fix:** Disable Start until recovery succeeds, show a retryable error on failure, store snapshots by run ID, and enforce one active run transactionally.

9. **MAJOR — STILL OPEN: VoiceOver cannot activate End or Unlock.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) has pointer and keyboard hold handlers but no click activation path. A VoiceOver double-tap cannot complete the hold; on the locked screen, Unlock is the only control.  
   **Fix:** Add an accessible activation path that opens an End or Unlock confirmation with Cancel, while retaining hold for touch. Verify both with VoiceOver on an iPhone.

10. **MAJOR — STILL OPEN: “Skip the rest” discards answers already selected.**  
    [funnel.ts:317](/Users/rabah/projects/anygym/src/lib/intake/funnel.ts:317) clears fields for the whole personal-question group. For example, selecting Knees under “Go easy on” and then tapping Skip the rest can remove that restriction from the resulting plan.  
    **Fix:** Preserve answers already selected, including on the current screen; mark only unanswered subsequent fields as skipped. Test the saved profile and resulting plan.

11. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read error.**  
    [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32) checks whether profile and history reads are ready but not whether they failed. A failed profile read can be treated as an empty profile, so suggestions can ignore a saved “Go easy on” preference.  
    **Fix:** Distinguish failed reads from empty data, suppress recommendations until required reads succeed, and offer Retry.

12. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
    [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172) excludes exercise photos from precaching, while [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17) warms the current plan and permanent substitutions. An unseen Quick exercise outside that plan can lack its demo in a basement, contrary to SPEC §0.  
    **Fix:** Make every eligible demo frame available offline after first load, and test an unseen Quick exercise outside the current plan after disconnecting.

This was a read-only source review. I did not rerun the earlier failure-injection reproductions or test VoiceOver, offline behavior, or app termination on a physical iPhone. The required status helper could not write its log in the read-only sandbox.