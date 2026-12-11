I found four issues in the built save and undo flows. All were reported previously and remain **STILL OPEN** in the current source. The first two require overlapping app contexts; the third requires an interrupted or failed write.

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A check is shown immediately, but its IndexedDB journal registration happens later and does not share Finish’s session lock. If another context finishes before the submission becomes visible to it, the workout can finish without that set; the delayed Log then finds an ended workout. This timing is a source-level race, not a fresh device reproduction.  
   **Fix:** Admit submissions under the same cross-context lock as Finish, verify the session is active, and durably register them before releasing the lock. Finish must refuse unresolved registrations and preserve them for Finish Undo. Until admission succeeds, show the check as pending rather than saved.

2. **MAJOR — STILL OPEN: Finish can accept different values as proof that a submission was saved.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish treats a submitted draft as resolved when any saved set or receipt has its ID; it does not compare the payload. If two contexts submit different values under that ID, the receipt for one can let Finish proceed while the other input remains unsaved.  
   **Fix:** Compare the submitted payload fingerprint with the receipt or saved set using the existing conflict and lineage rules. Treat mismatched or unknown payloads as unresolved and retain them for retry.

3. **MAJOR — STILL OPEN: An interrupted Log returns as an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after the submission reaches the journal but before the set commits, recovery retains the values but the row does not identify the earlier check as unsaved. The lifter can continue believing the set was recorded. Finish separately detects unresolved submissions.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after its commit succeeds.

4. **MINOR — STILL OPEN: Retrying a set, then undoing a deletion, can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   Retry placement considers saved sets but omits orders reserved by deleted sets awaiting Undo. A retry can take that order, and Undo then restores the deleted set at the same order. Both survive, but their display and “last time” ordering can be wrong.  
   **Fix:** Include outstanding tombstone orders when selecting the retry’s insertion point in the same transaction, and choose an unoccupied order that preserves tap order.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, update handling and recovery, including failed-write paths. I did not inject IndexedDB failures, rerun earlier reproductions, or test termination and cross-context timing on a physical iPhone. No files were edited.