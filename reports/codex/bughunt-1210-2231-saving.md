I found three **MAJOR** issues in the built save and undo flows. All were reported earlier and remain open in checkout `67140bef`.

1. **MAJOR — STILL OPEN: Finish can omit a set being submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   The checked row is mirrored asynchronously, and its journal registration does not share Finish’s session lock. If another context finishes before either write becomes visible, Finish can save the workout without that set. The delayed Log then finds an ended workout and cannot save it.  
   **Exact fix:** Register the submission under the same session lock as Finish, verify that the workout is still active, and make the submission durable before releasing the lock. Finish must reconcile those registrations before ending the workout.

2. **MAJOR — STILL OPEN: Finish can mistake different values for a saved submission.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish treats a submitted draft as resolved whenever *any* set or receipt has its ID. Two contexts can submit different values under that ID: if one saves 53 lb while the other’s 73 lb submission remains in the durable draft, Finish can accept the 53 lb receipt and end the workout without saving the 73 lb input.  
   **Exact fix:** Compare the submitted payload’s fingerprint with the receipt or committed set, using the same conflict and lineage rules as row reconciliation. Keep a different or unknown payload unresolved and available for retry; do not clear it on Finish.

3. **MAJOR — STILL OPEN: Retrying a set and then undoing a deletion can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   The retry placement calculation considers saved sets but omits the orders reserved by deleted sets awaiting Undo. A retry can take a deleted set’s order; Undo then restores the original set at that same order. Both sets survive, but their displayed order and “last time” history can be wrong.  
   **Exact fix:** Include outstanding tombstone orders when choosing the retry’s insertion point, in the same transaction, and choose an unoccupied order that preserves tap order. Cover retry followed by Undo in a regression test.

The other five issues listed in the December 5–6 saving reports have corresponding fixes in the current source, so I have not repeated them. This was a **read-only source review**, including the Log, Edit, Delete, Undo, Finish, update and recovery paths. I did not inject IndexedDB failures, rerun the earlier reproductions, or test iOS termination or update timing on a device; the interleavings above are based on the code and earlier reports.