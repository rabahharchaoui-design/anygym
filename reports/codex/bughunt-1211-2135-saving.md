I found four issues in the built save and undo flows. All were reported earlier and remain **STILL OPEN** in the source. The first two require overlapping app contexts; their timing is source-traced, not newly reproduced.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A Log is marked submitted before its journal registration completes. If another app context finishes the workout in that interval, Finish can save without the set; the delayed Log then encounters an ended workout.  
   **Exact fix:** Register each submission durably under the same session lock as Finish, verify that the workout is active, and make Finish refuse unresolved registrations. Show the check as pending until registration succeeds.

2. **MAJOR — STILL OPEN: Finish can accept the wrong values as proof of saving.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74), [workoutFinish.ts:112](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:112)  
   Finish treats a submitted draft or journal entry as resolved when a set or receipt with the same ID exists, without comparing its values. If two contexts submit different weights or reps under that ID, one receipt can allow Finish while the other input remains unsaved.  
   **Exact fix:** Compare the submitted payload against the receipt or saved set using the existing fingerprint and lineage rules. Keep mismatched or unproven submissions unresolved and available to retry.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after a Log reaches the journal but before the set commits, recovery retains the values, but the row returns unchecked without explaining that the earlier Log needs retrying. The set is absent from history unless retried; Finish does separately detect unresolved submissions.  
   **Exact fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit.

4. **MINOR — STILL OPEN: Retry followed by Undo can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   Retry placement considers saved sets but omits orders reserved by deleted sets awaiting Undo. A retry can take that order, after which Undo restores the deleted set at the same order. Both survive, but their display and “last time” order can be wrong.  
   **Exact fix:** Include outstanding tombstone orders when choosing the retry’s insertion point in the same transaction, and select an unoccupied order that preserves tap order.

This was a read-only source audit of Log, Edit, Delete, Undo, Finish, update handling, and restart recovery, including failed-write paths. I did not inject IndexedDB failures, rerun prior reproductions, or test iOS termination and cross-context timing on a physical iPhone. No files were edited.