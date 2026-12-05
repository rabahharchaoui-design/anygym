I found **six save-safety issues that remain open** in the current checkout. The two-row queue issue in the earlier report has been addressed in the current source, so I have not repeated it. The Finish issue has been narrowed by the new durable-mirror check but still has a registration race.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set from another app context.**  
   [useLogRow.ts:59](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:59), [rowLog.ts:220](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:220), [workoutFinish.ts:72](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:72)  
   The submitted draft is written asynchronously, and Log registration does not share Finish’s session lock. If another context finishes before the submitted mark reaches the IndexedDB mirror or journal, Finish can see neither and save without that set. A failed journal write makes the missing registration especially consequential. The new mirror check closes the earlier case where the mark has already reached IndexedDB.  
   **Fix:** Register each submission under the session lock before Finish can pass its checks; reconcile submitted drafts against receipts and cancellations in the Finish transaction, and include the reconciled state in its Undo snapshot.

2. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:169](/Users/rabah/projects/anygym/src/lib/setTable.ts:169)  
   Two contexts can assign revisions independently. When a receipt has a higher revision, reconciliation removes a draft even if its different payload was never committed; the fingerprint comparison only protects equal revisions.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

3. **MAJOR — STILL OPEN: Discard followed by Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10), [discardWorkout.ts:15](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:15)  
   Discard can consider a workout empty when a failed Log exists only as a draft. Undo restores the session and drafts separately and reports success without waiting for the draft’s durable write. If that write fails and iOS kills the app, the restored workout can lack the set input.  
   **Fix:** Refuse Discard while submissions or corrections are unresolved. Restore the session, counter, drafts and associated live state in one transaction, and report Undo success only after it commits.

4. **MAJOR — STILL OPEN: A stale “Keep deleted” action can remove a corrected set.**  
   [tombstones.ts:129](/Users/rabah/projects/anygym/src/db/tombstones.ts:129), [workoutSets.ts:136](/Users/rabah/projects/anygym/src/db/workoutSets.ts:136)  
   If a deletion is undone in another context and the restored set is edited, an older cancellation can delete the corrected set: editing leaves the restoration token in place, so the cancellation still recognizes the set as its restored copy.  
   **Fix:** Invalidate restoration provenance transactionally when a set is edited or its type changes, and reject stale cancellation when the restored set has changed or has pending corrections.

5. **MAJOR — STILL OPEN: A removed draft can reappear.**  
   [drafts.ts:142](/Users/rabah/projects/anygym/src/lib/drafts.ts:142)  
   During the durable merge, a clean cached draft is copied back when the IndexedDB slot is absent. With localStorage unavailable, that includes a slot another context deliberately removed. Old weight and reps can reappear and be logged again.  
   **Fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including absence; refresh memory from the committed merge.

6. **MAJOR — STILL OPEN: A backup can omit a retained edit.**  
   [backup.ts:83](/Users/rabah/projects/anygym/src/db/backup.ts:83)  
   Held corrections are captured before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections. Restoring that backup returns the older values.  
   **Fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

This was a **read-only source audit** of checkout `77720e9b`, scoped to built functionality and the requested save paths. I did not inject IndexedDB failures, rerun the earlier reproductions, or test termination and update timing on a physical iPhone; the cross-context interleavings above are conclusions from the code. The required status helper was run in dry-run mode because its normal mode writes a log.