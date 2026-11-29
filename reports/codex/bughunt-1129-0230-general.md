I found 12 issues in completed features that remain **STILL OPEN** from earlier Codex reports. The most serious saving cases require a storage failure, overlapping app contexts, or both.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but not submitted rows held only in the durable draft mirror. If a journal write fails in another context, Finish can save the workout without that set.  
   **Fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Undo snapshot.

2. **MAJOR — STILL OPEN: A recovery read failure can jeopardize an unfinished run.**  
   [runEngine.ts:249](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:249) treats a storage error as though no run exists and allows a new run to start. Its snapshot can overwrite the earlier run’s recovery snapshot.  
   **Fix:** Distinguish a read error from an empty result, offer Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Retry can save a different weight from the one displayed.**  
   [useExerciseRows.ts:72](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:72) rebuilds a failed row using current equipment settings, while [useLogRow.ts:69](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:69) retries its stored draft. An earlier review reproduced **125 lb displayed while Retry saved 135 lb** after a bar change.  
   **Fix:** Display and retry the same canonical submitted load, including bar, collars, machine starting resistance and horn count. Replace it only when the user confirms a correction.

4. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) checks for a different payload only when draft and receipt revisions match. Separate contexts allocate revisions independently, so a lower-revision draft containing values that never saved can be discarded.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN: Rapid checks can acknowledge an unwritten set.**  
   [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns an existing exercise write’s promise even for a different submission ID. Two claims made before their deferred writes start can therefore report success for one write. An earlier audit reproduced the interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct submissions, and acknowledge each only after its own write commits.

6. **MAJOR — STILL OPEN: Discard and Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10) can consider a workout empty when a failed submission exists only as a draft. [discardWorkout.ts:21](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:21) restores the session and drafts separately and reports success before a durable draft write. A subsequent write failure and app termination can lose the input.  
   **Fix:** Refuse Discard while submissions or corrections are unresolved. Restore the session, counter, drafts and associated live state in one transaction; report Undo success only after it commits.

7. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections, so restoring returns older values.  
   **Fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

8. **MAJOR — STILL OPEN: A removed draft can reappear.**  
   [drafts.ts:210](/Users/rabah/projects/anygym/src/lib/drafts.ts:210) can reinsert a clean cached draft when its IndexedDB slot is absent. With localStorage unavailable, that includes a draft deliberately removed in another context; old weight and reps can return and be logged again.  
   **Fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt committed state, including absence; refresh memory from the committed merge.

9. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) assigns every exercise with “cable” in its name the same machine key. At a gym with stations using different stack increments, configuring one changes the picker for the other, potentially offering and saving an unavailable pin weight.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

10. **MAJOR — STILL OPEN: A dumbbell range can be reinterpreted in the wrong unit.**  
    [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not verify the entry unit. After a unit change, a cached **5–50 lb** range can be stored as **5–50 kg**, offering weights the gym may not have.  
    **Fix:** Store the unit with the cached range, pass the entry unit to the setter, and reject a mismatch inside its transaction. Clear or revalidate cached fields when the gym unit changes.

11. **MAJOR — STILL OPEN: Stack add-ons can trigger a false plateau.**  
    [recovery.ts:137](/Users/rabah/projects/anygym/src/lib/coach/recovery.ts:137) compares pin values without add-ons. Hard workouts at **100 + 25 lb** and **100 + 50 lb** can be described as the same weight and prompt a lighter target, although recorded resistance increased from 125 to 150 lb.  
    **Fix:** Compare complete saved loads using `sameResistance()` and format the explanation from complete resistance.

12. **MAJOR — STILL OPEN: Run setup accesses location before a run is active.**  
    [RunStart.tsx:52](/Users/rabah/projects/anygym/src/screens/run/RunStart.tsx:52) enables [useGeo.ts:79](/Users/rabah/projects/anygym/src/hooks/useGeo.ts:79), which automatically starts a location watch when permission is already granted. This conflicts with SPEC §0’s “only while a run is active.” Completed PLAN item 4.2 calls for this setup behavior, so the documents conflict.  
    **Fix:** To satisfy SPEC §0, start the location watch only when the run becomes active, stop it when the run ends, and update the setup GPS status accordingly.

This was a read-only source review; I made no edits. I checked prior reports against the current source but did not rerun their failure-injection reproductions or test on a physical iPhone. The timing-dependent cases therefore remain unverified on a physical device.