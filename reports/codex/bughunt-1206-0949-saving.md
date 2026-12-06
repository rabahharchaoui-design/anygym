I found six save-safety issues that remain in checkout `b8331ec0`. All were reported earlier and are marked **STILL OPEN**. Most require overlapping app contexts, a storage failure, or both; I did not reproduce those interleavings in this review.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:220](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:220), [workoutFinish.ts:72](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:72)  
   The submitted draft is mirrored asynchronously, and Log registration does not take Finish’s session lock. If another context finishes before the submission reaches the mirror or journal, Finish can see neither and save without it. The later Log cannot land in the ended workout.  
   **Exact fix:** Register each submission under the session lock, checking that the workout is still active. Under that same lock, have Finish reconcile submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in its Undo snapshot.

2. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:169](/Users/rabah/projects/anygym/src/lib/setTable.ts:169)  
   Separate contexts can assign revisions independently. Reconciliation checks for a different payload only when revisions match, so a higher-revision receipt can consume a lower-revision draft whose different values never saved. After recovery, those values are gone.  
   **Exact fix:** Consume a draft only when committed evidence matches its payload or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

3. **MAJOR — STILL OPEN: Discard followed by Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10), [discardWorkout.ts:15](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:15)  
   Discard can treat a workout as empty when a failed Log exists only as a draft. Undo restores the session and drafts separately and returns success without waiting for the draft’s durable write. If that write fails and iOS kills the app, the restored workout can lack the submitted input.  
   **Exact fix:** Refuse Discard while submissions or corrections are unresolved. Persist the discard snapshot and restore the session, counter, drafts and associated live state in one transaction; report Undo success only after commit.

4. **MAJOR — STILL OPEN: A stale “Keep deleted” action can remove a corrected set.**  
   [tombstones.ts:129](/Users/rabah/projects/anygym/src/db/tombstones.ts:129), [workoutSets.ts:136](/Users/rabah/projects/anygym/src/db/workoutSets.ts:136)  
   If another context restores a deleted set and edits it, an older cancellation can still delete the corrected set: the edit leaves the restoration token intact, so the cancellation recognizes it as the restored copy.  
   **Exact fix:** Invalidate restoration provenance transactionally on edits and type changes, and reject stale cancellation when the restored set has changed or has pending corrections.

5. **MAJOR — STILL OPEN: A removed draft can reappear.**  
   [drafts.ts:142](/Users/rabah/projects/anygym/src/lib/drafts.ts:142)  
   The durable merge copies a clean cached draft back when its IndexedDB slot is absent. With localStorage unavailable, that includes a slot deliberately removed by another context. Old weight and reps can reappear and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including an absent slot; refresh memory from the committed merge.

6. **MAJOR — STILL OPEN: A backup can omit a retained edit.**  
   [backup.ts:83](/Users/rabah/projects/anygym/src/db/backup.ts:83)  
   Held corrections are captured before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections. Restoring that backup returns the older values.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

I traced the built Log, Edit, Delete, Undo, Finish, update and startup-recovery paths against the earlier reports. The previously reported rapid-check queue issue has been addressed in the current source, so it is omitted. This was a read-only source review: I did not inject IndexedDB failures, rerun prior reproductions, or test process termination and update timing on a physical iPhone. The cross-context timing in finding 1 is a code-based conclusion, not a device reproduction.