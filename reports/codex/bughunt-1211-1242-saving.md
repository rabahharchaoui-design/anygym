I found four issues in built save and undo flows. All were reported earlier and are **STILL OPEN** in the current source. The first two require overlapping app contexts.

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A check is marked locally before its IndexedDB journal registration. If another context finishes the workout before the submission reaches the shared draft mirror or journal, Finish can save without it; the delayed Log then encounters an ended workout.  
   **Exact fix:** Admit each submission under the same cross-context session lock as Finish, verify the session is active, and durably register the submission before releasing the lock. Finish must refuse unresolved registrations and preserve them for Finish Undo. Show the check as pending until admission succeeds.

2. **MAJOR — STILL OPEN: Finish can accept another payload as proof that a set was saved.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish treats a submitted draft as resolved if a set or receipt with its ID exists, without comparing values. If two contexts submit different weight or reps under that ID, one receipt can let Finish proceed while the other input remains unsaved.  
   **Exact fix:** Compare the submitted payload fingerprint with the receipt or saved set using the existing conflict and lineage rules. Treat mismatched or unknown evidence as unresolved and retain that input for retry.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after a submission reaches the journal but before its set commits, recovery retains the values, but the row returns unchecked without saying the earlier submission needs retrying. The lifter can continue believing the set was recorded. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after its commit succeeds.

4. **MINOR — STILL OPEN: Retry followed by Undo can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   Retry placement considers saved sets but omits orders reserved by deleted sets awaiting Undo. A retry can take that order, and Undo then restores the deleted set at the same order. Both sets survive, but their display and “last time” order can be wrong.  
   **Exact fix:** Include outstanding tombstone orders when selecting the retry’s insertion point in the same transaction, and choose an unoccupied order that preserves tap order.

This was a read-only source audit. I did not inject IndexedDB failures, rerun earlier reproductions, or test termination and cross-context timing on a physical iPhone; the races above are source-traced, not newly reproduced. I excluded earlier findings whose current implementations address them. The required status script could not write its `/tmp` log under the read-only sandbox.