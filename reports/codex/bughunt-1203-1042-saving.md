I found **seven previously reported save-safety issues that remain open** in the current checkout. Most require a failed write, overlapping app contexts, or both. PLAN tracks them as SV1–SV4; the affected logging, editing, deletion, undo, finish and backup features are already built.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [workoutFinish.ts:80](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:80), [useFinish.ts:77](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:77)  
   If another app context’s Log journal write fails, its submitted row can exist only in the durable draft mirror. Finish checks journals and held edits but does not reconcile that mirror, so it can finish without the set and clear recovery input.  
   **Fix:** Register submissions under the session lock. During Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include reconciled state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: Two rapid checks can acknowledge only one write.**  
   [useLogRow.ts:34](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:34), [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77)  
   Two rows can be claimed before their deferred writes start. If the writes overlap, the second can receive the first row’s successful promise without writing its own set. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each claim only after its own write commits.

3. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:163](/Users/rabah/projects/anygym/src/lib/setTable.ts:163)  
   Separate contexts can allocate draft revisions independently. Reconciliation checks for different payloads only at equal revisions, so it can consume a lower-revision draft whose values were never committed. On recovery, those values are gone.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: Discard followed by Undo can lose a failed submission.**  
   [discard.ts:10](/Users/rabah/projects/anygym/src/db/discard.ts:10), [discardWorkout.ts:15](/Users/rabah/projects/anygym/src/hooks/discardWorkout.ts:15)  
   Discard can consider a workout empty when a failed Log exists only as a draft. Undo restores the session and drafts separately and reports success without waiting for the draft’s durable write. If that write fails and iOS kills the app, the restored workout can lack the set input.  
   **Fix:** Refuse Discard while submissions or corrections are unresolved. Persist the discard snapshot and restore the session, counter, drafts and associated live state in one transaction; report Undo success only after it commits.

5. **MAJOR — STILL OPEN: A removed draft can reappear.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194)  
   When localStorage is unavailable, the durable merge can reinsert a clean cached draft whose IndexedDB slot is absent, including after another context deliberately removed it. Old weight and reps can reappear and be logged again.  
   **Fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt committed state, including absence; refresh memory from the committed merge.

6. **MAJOR — STILL OPEN: A stale “Keep deleted” action can remove a corrected set.**  
   [tombstones.ts:141](/Users/rabah/projects/anygym/src/db/tombstones.ts:141), [workoutSets.ts:115](/Users/rabah/projects/anygym/src/db/workoutSets.ts:115)  
   If a deletion is undone in another context and the restored set is edited, an older cancellation can still delete the corrected set because the edit leaves its restoration provenance intact.  
   **Fix:** Invalidate restoration provenance transactionally on edits and type changes, and reject stale cancellation when the restored set has changed or has pending corrections.

7. **MAJOR — STILL OPEN: A backup can omit a retained edit.**  
   [backup.ts:83](/Users/rabah/projects/anygym/src/db/backup.ts:83)  
   Held corrections are captured before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections. Restoring that backup returns the older values.  
   **Fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

This was a **read-only source audit** at commit `7002096d`. I reviewed the earlier saving reports and traced the built paths, including update and startup recovery. I did not rerun the earlier reproductions, inject IndexedDB failures, or test iOS termination and service-worker timing on a physical iPhone. The update guard treats an unreadable activity state as active; that protection does not close the issues above.