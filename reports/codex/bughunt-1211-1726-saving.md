I found four issues in built workout-saving flows. All were reported earlier and are **STILL OPEN** in the current source. The first two require overlapping app contexts; the others can follow an interrupted or failed write.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   The check appears before the submission is durably registered. If another app context finishes the workout before the submission reaches the shared draft mirror or journal, Finish can save without it; the delayed Log then encounters an ended workout.  
   **Exact fix:** Admit each submission under the same cross-context session lock as Finish, verify the workout is active, and durably register it before releasing the lock. Finish must refuse unresolved registrations and preserve them for Finish Undo. Show the check as pending until registration succeeds.

2. **MAJOR — STILL OPEN: Finish can accept the wrong values as proof of a saved set.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74), [workoutFinish.ts:112](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:112)  
   Finish considers a submitted draft or journal entry resolved when a set or receipt with the same ID exists, without comparing its payload. If two contexts submit different weight or reps under that ID, one receipt can let Finish proceed while the other input remains unsaved.  
   **Exact fix:** Compare the submitted payload fingerprint with the receipt or saved set using the existing conflict and lineage rules. Keep mismatched or unknown evidence unresolved and retain the input for retry.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after the submission reaches the journal but before the set commits, recovery retains the values, but the row returns unchecked without explaining that the earlier check still needs saving. The lifter can continue believing it was recorded. Finish separately detects unresolved submissions.  
   **Exact fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after its commit succeeds.

4. **MINOR — STILL OPEN: Retry followed by Undo can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   Retry placement considers saved sets but omits orders reserved by deleted sets awaiting Undo. A retry can take that order, and Undo then restores the deleted set at the same order. Both survive, but their display and “last time” order can be wrong.  
   **Exact fix:** Include outstanding tombstone orders when selecting the retry’s insertion point in the same transaction, and choose an unoccupied order that preserves tap order.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, update handling and restart recovery, including failed-write paths. I did not inject IndexedDB failures, rerun the earlier reproductions, or test termination and cross-context timing on a physical iPhone; the races are source-traced rather than newly reproduced. The update guard treats a failed activity read as active, and startup blocks when mirror restoration fails. Earlier findings whose current implementations address them are omitted.