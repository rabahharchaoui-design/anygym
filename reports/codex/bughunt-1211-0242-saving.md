I found four issues in completed workout-saving features. All were reported earlier and are **STILL OPEN** in this checkout (`026a462b`). The first two require overlapping app contexts; the ordering issue requires a failed submission and a subsequent Undo.

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A check is marked locally before its durable journal registration. If another context finishes in that interval, Finish can see no submission and save the workout without the set. The delayed Log then finds an ended workout.  
   **Exact fix:** Register each submission durably under the same session lock used by Finish, checking that the session is active. Finish must reject unresolved registrations and preserve their state for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept the wrong values as proof of a saved set.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish treats a submitted draft as resolved if a set or receipt has the same ID, without comparing the submitted values. If two contexts submit different values under that ID, a receipt for one can stand in for the other; the workout can finish without the latter input.  
   **Exact fix:** Compare the submitted payload fingerprint with the committed receipt or set, using the existing conflict and lineage rules. Keep mismatched or unknown payloads unresolved and available for retry.

3. **MAJOR — STILL OPEN: A recovered failed Log looks like an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after a submission is journaled but before it commits, recovery retains the values but does not identify the earlier check as unsaved. The lifter may continue believing the set was recorded. Finish separately checks for unresolved submissions.  
   **Exact fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submission and clear the warning only after it commits.

4. **MINOR — STILL OPEN: Retry followed by Undo can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   The placement calculation for a retried set considers saved sets but omits orders reserved by deleted sets awaiting Undo. A retry can take that order; Undo restores the deleted set at the same order. Both sets survive, but display and “last time” ordering can be wrong.  
   **Exact fix:** Include outstanding tombstone orders when selecting the retry’s insertion point in the same transaction, and choose an unoccupied order that preserves tap order.

I traced Log, Edit, Delete, Undo, Finish, update handling and startup recovery in the source, including failed-write paths. This was a read-only review: I did not inject IndexedDB failures, rerun the earlier reproductions, or test iOS termination and timing races on a physical phone. The interleavings above are source-level conclusions.