The most consequential open issues involve recovery after a failed write, equipment settings that can offer incorrect weights, and run accessibility. All findings below were reported earlier and are **still open** in the source reviewed.

1. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:176](/Users/rabah/projects/anygym/src/lib/setTable.ts:176) treats a different payload as a conflict only when its revision matches the receipt. Separate app contexts can allocate revisions independently, so a higher-revision receipt can consume a different draft that never saved.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

2. **MAJOR — STILL OPEN: Discard and Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10) can treat a workout as empty when a failed submission exists only as a draft. [discardWorkout.ts:21](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:21) restores the session separately from its drafts and reports success without waiting for their durable write. If the app is killed after that write fails, the restored workout can lack the set input.  
   **Fix:** Refuse Discard while submissions or corrections are unresolved. Restore the session, counter, drafts and associated live state atomically, and report Undo success only after the transaction commits.

3. **MAJOR — STILL OPEN: A stale “Keep deleted” can remove a corrected set.**  
   [tombstones.ts:141](/Users/rabah/projects/anygym/src/db/tombstones.ts:141) can delete a set restored in another context after it has been edited, because the edit leaves the restoration provenance intact.  
   **Fix:** Invalidate restoration provenance transactionally on edits and type changes; reject stale cancellation when the restored set has changed or has pending corrections.

4. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) reads held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns the older values.  
   **Fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and receipts. Coordinate fallback capture and mutation registration under the session lock.

5. **MAJOR — STILL OPEN: Starting a run can put an unfinished run at risk.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a recovery read error as no run, and [runEngine.ts:284](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:284) does not itself prevent Start while restoration is pending. A new run can replace the shared recovery snapshot, leaving the previous run unrecoverable as it was.  
   **Fix:** Disable Start until recovery succeeds, show a retryable error on failure, store snapshots by run ID, and enforce one active run transactionally.

6. **MAJOR — STILL OPEN: “Skip the rest” discards selected restrictions.**  
   [funnel.ts:317](/Users/rabah/projects/anygym/src/lib/intake/funnel.ts:317) marks the entire personal-question group skipped. For example, selecting Knees under “Go easy on” and then tapping Skip the rest can remove that restriction from the resulting plan.  
   **Fix:** Preserve answers already selected, including on the current screen, and mark only unanswered subsequent fields as skipped. Test both the saved profile and resulting plan.

7. **MAJOR — STILL OPEN: Up next can ignore restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32) checks whether profile and history reads are ready but not whether they failed. A failed profile read can be treated as an empty profile, so a suggestion can ignore a saved “Go easy on” preference.  
   **Fix:** Distinguish failed reads from empty data, suppress recommendations until required reads succeed, and offer Retry.

8. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise named “cable” to `cable_station`. If two stations have different stack increments, configuring one changes the picker for the other; the app can offer and save an unavailable pin weight.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID.

9. **MAJOR — STILL OPEN: A dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) accepts them without checking the originating unit. If the gym changes units in another context while the screen remains open, a cached 5–50 lb range can be restored as 5–50 kg.  
   **Fix:** Cache and submit the range with its unit, reject a mismatch inside the transaction, and clear or revalidate the cache when the gym unit changes.

10. **MAJOR — STILL OPEN: Clearing the dumbbell range leaves the old rack available.**  
    [GymEquipment.tsx:55](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:55) ignores an undefined range, including the value emitted when a field is cleared. The old range remains saved, so the picker can continue offering weights after the user removed it.  
    **Fix:** Pass explicit `null` to `setGymEquipment` when the range is cleared, and keep the picker unavailable until a valid range is saved.

11. **MAJOR — STILL OPEN: VoiceOver cannot activate End or Unlock.**  
    [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) has pointer and keyboard hold handlers but no click activation path. A VoiceOver double-tap cannot complete the hold; on the locked screen, Unlock is the only control.  
    **Fix:** Add an accessible activation path that opens an End or Unlock confirmation with Cancel, while retaining hold for touch. Verify both with VoiceOver on an iPhone.

12. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
    [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172) excludes exercise photos from precaching, while [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17) warms the current plan and permanent substitutions. An unseen Quick exercise outside that plan can lack its demo in a basement, contrary to SPEC §0.  
    **Fix:** Make every eligible demo frame available offline after first load, and test an unseen Quick exercise outside the current plan after disconnecting.

This was a read-only source review; I did not edit files or rerun the earlier failure-injection reproductions. I did not verify VoiceOver, offline behavior, or app termination on a physical iPhone. The earlier rapid-check queue and submitted-draft Finish findings are addressed in the current source and are excluded.