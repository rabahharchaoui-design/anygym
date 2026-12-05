I found **seven previously reported save-safety issues that remain open** in the current source. PLAN tracks their fixes as SV1–SV4. Most require a failed write, overlapping app contexts, or both.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [workoutFinish.ts:80](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:80), [useFinish.ts:77](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:77)  
   If a Log journal write fails in another app context, the submitted row can exist only in the durable draft mirror. Finish checks the journal and held edits but does not reconcile that mirror. It can save the workout without the set and clear its recovery input.  
   **Fix:** Register submissions under the session lock. In the Finish transaction, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: Rapid checks can acknowledge a set without writing it.**  
   [useLogRow.ts:34](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:34), [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77)  
   Two different rows can be claimed before their deferred writes begin. If their writes overlap, the second receives the first row’s promise without its own write running. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each claim only after its own write commits.

3. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:163](/Users/rabah/projects/anygym/src/lib/setTable.ts:163)  
   Separate contexts allocate draft revisions independently, but reconciliation checks for different payloads only when revisions match. A lower-revision draft with different values can be removed against a higher-revision receipt even though those values never committed.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: Discard followed by Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10), [discardWorkout.ts:15](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:15)  
   Discard can treat a workout as empty when a failed Log exists only as a draft. Undo restores the session and drafts separately and reports success without waiting for the draft’s durable write. If that write fails and iOS kills the app, the restored workout can lack the set input.  
   **Fix:** Refuse Discard while submissions or corrections are unresolved. Persist the discard snapshot and restore the session, counter, drafts and associated live state in one transaction; report Undo success only after it commits.

5. **MAJOR — STILL OPEN: A removed draft can reappear.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194)  
   When localStorage is unavailable, the durable merge can reinsert a clean cached draft whose IndexedDB slot is absent, including after another context deliberately removed it. Old weight and reps can reappear and be logged again.  
   **Fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including absence; refresh memory from the committed merge.

6. **MAJOR — STILL OPEN: A stale “Keep deleted” action can remove a corrected set.**  
   [tombstones.ts:141](/Users/rabah/projects/anygym/src/db/tombstones.ts:141), [workoutSets.ts:110](/Users/rabah/projects/anygym/src/db/workoutSets.ts:110)  
   If a deletion is undone in another context and the restored set is edited, an older cancellation can still delete the corrected set because the edit leaves its restoration provenance intact.  
   **Fix:** Invalidate restoration provenance transactionally on edits and type changes, and reject stale cancellation when the restored set has changed or has pending corrections.

7. **MAJOR — STILL OPEN: A backup can omit a retained edit.**  
   [backup.ts:83](/Users/rabah/projects/anygym/src/db/backup.ts:83)  
   Held corrections are captured before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections. Restoring that backup returns the older values.  
   **Fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

I traced the built Log, Edit, Delete, Undo, Finish, update and startup-recovery paths. The update guard treats unreadable activity as active, committed Logs have receipts, and recovery handles journaled writes and accepted deletion undos. Those protections do not close the cases above.

This was a read-only source review. I did not rerun the earlier reproductions, inject IndexedDB failures, or test iOS termination and service-worker timing on a physical iPhone. The required status helper could not write its log in the read-only sandbox.