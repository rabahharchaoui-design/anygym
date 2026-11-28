The most serious open issues can lose workout or run data, or save a different weight from the one shown. All findings below were reported earlier and remain **STILL OPEN** in the current source.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but not submitted rows held only in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without that set.  
   **Exact fix:** Register submissions under the session lock. During Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Undo snapshot.

2. **MAJOR — STILL OPEN: A failed recovery read can jeopardize an unfinished run.**  
   [runEngine.ts:249](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:249) treats a storage read error as if there were no run. Starting another run can overwrite the shared snapshot in [runs.ts:37](/Users/rabah/projects/anygym/src/db/runs.ts:37), compromising recovery of the earlier route.  
   **Exact fix:** Distinguish read failure from an empty result, offer Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Retry can save a different weight from the one shown.**  
   [useExerciseRows.ts:72](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:72) rebuilds a failed row using current equipment settings, while [useLogRow.ts:69](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:69) retries the stored draft. An earlier report reproduced **125 lb displayed after a bar change while Retry saved 135 lb**.  
   **Exact fix:** Display and retry the same canonical submitted load, including its bar, collars, machine starting resistance and horn count. Replace that snapshot only when the user confirms a correction.

4. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) checks for a different payload only when draft and receipt revisions match. Separate contexts allocate revisions independently, so a lower-revision draft containing values that never saved can be discarded against a higher-revision receipt.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN: Rapid checks can acknowledge an unwritten set.**  
   [useLogRow.ts:55](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:55) claims a row before its deferred write begins; [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns an existing exercise write’s promise even for a different submission ID. Overlapping claims can therefore report success for one write. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct submissions, and acknowledge each only after its own write commits.

6. **MAJOR — STILL OPEN: Discard and Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10) can consider a workout empty when a failed submission exists only as a draft. [discardWorkout.ts:21](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:21) restores the session and drafts separately and reports success without waiting for a durable draft write. A subsequent write failure and app kill can leave the restored workout without that input.  
   **Exact fix:** Refuse Discard while submissions or corrections are unresolved. Restore the session, counter, drafts and associated live state in one transaction, and report Undo success only after commit.

7. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns older values.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

8. **MAJOR — STILL OPEN: A removed draft can reappear.**  
   [drafts.ts:210](/Users/rabah/projects/anygym/src/lib/drafts.ts:210) can reinsert a clean cached draft when its IndexedDB slot is absent. With localStorage unavailable, that includes a draft deliberately removed in another context; old weight and reps can return as a pending row and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt committed state, including absence; refresh memory from the committed merge.

9. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) assigns every exercise whose name contains “cable” the same machine key. At a gym with stations using different stack increments, configuring one changes the picker for the other, which can offer and save an unavailable pin weight.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

10. **MAJOR — STILL OPEN: A dumbbell-range edit can reinterpret pounds as kilograms.**  
    [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not check the entry unit. After a unit change, a cached **5–50 lb** range can be stored as **5–50 kg**, offering weights that may not exist at the gym.  
    **Exact fix:** Store the unit with the cached range, pass the entry unit to the setter, and reject a mismatch inside its transaction. Clear or revalidate the fields and cache when the gym unit changes.

11. **MAJOR — STILL OPEN: Stack add-ons can trigger a false plateau.**  
    [recovery.ts:137](/Users/rabah/projects/anygym/src/lib/coach/recovery.ts:137) compares pin values without add-ons. Hard workouts at **100 + 25 lb** and **100 + 50 lb** can be described as the same weight and prompt a lighter target, although resistance increased from 125 to 150 lb.  
    **Exact fix:** Compare complete saved loads with `sameResistance()` and format the explanation using complete resistance.

12. **MAJOR — STILL OPEN: Run setup accesses location before a run is active.**  
    [RunStart.tsx:52](/Users/rabah/projects/anygym/src/screens/run/RunStart.tsx:52) enables [useGeo.ts:79](/Users/rabah/projects/anygym/src/hooks/useGeo.ts:79) before Start. Once permission has been granted, opening Run automatically starts a location watch, conflicting with SPEC §0. Completed PLAN item 4.2 calls for this setup behavior, so the instructions conflict.  
    **Exact fix:** To satisfy SPEC §0, start the location watch only when the run becomes active and stop it when the run ends; update the setup GPS status accordingly.

This was a targeted, read-only source review. I did not rerun the earlier failure-injection reproductions or test on a physical iPhone, and I did not exhaustively inspect every historical report or source file. Several data-loss cases require storage failures, overlapping app contexts, or both.