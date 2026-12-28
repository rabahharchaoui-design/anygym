STATUS: HANDLED by Claude Dec 27: all three are covered by the Dec 27 checkpoint bfe2ee01 (crash screen checks before it says saved; value comparison at Finish and the two-context tests); the review read the older checkout.

I found one confirmed data-loss risk and two unresolved cross-context risks in the current checkout. All three appeared in earlier reports and are **STILL OPEN** here.

1. **MAJOR — STILL OPEN: Crash recovery can erase a set or correction held only in memory.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132)

   If both storage copies fail, a draft can remain only in memory. A subsequent React render error tells the user “Your workout is saved” and offers Reload, which destroys that remaining copy.

   **Fix:** Before reload, check for memory-only drafts and unresolved corrections and wait for pending writes. If data is not durable, say so and offer retry or a way to copy its values; reload only after it is saved or the user explicitly discards it.

2. **MAJOR — STILL OPEN, uncertain: Finish may omit a conflicting Log from another app context.**  
   [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two contexts can submit different values under the same draft ID. Journal recovery skips an entry if that ID is already committed, and Finish accepts the journal entry based on the ID without comparing its payload. If the differing values survive only in the journal, Finish can delete that entry without saving them.

   **Fix:** Compare the journal payload with the committed receipt using the existing fingerprint and lineage rules. Keep a mismatch as an unresolved submission and require the user to save or explicitly discard it before Finish. Add a fault-injection test covering conflicting submissions, loss of the draft mirror, recovery and Finish.

   **Uncertainty:** The journal-only state has not been reproduced; other orderings can preserve the input in the draft mirror or Finish snapshot.

3. **MAJOR — STILL OPEN, uncertain: Finish may miss a Log while its mirror write fails.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)

   A row is marked submitted before its journal entry is registered. If the mirror write fails and another context finishes in that interval, Finish may miss the submission; the delayed Log then encounters an ended workout.

   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the payload before acknowledging it. If registration fails, retain the values and show that the set was not saved. Provide coordination when Web Locks is unavailable.

   **Uncertainty:** This timing and failure case has not been reproduced. It needs a targeted failed-mirror race test; an earlier report records disagreement based on transaction-ordering tests.

This was a read-only source review. I traced the built Log, Edit, Delete, Undo, Finish, update and restart safeguards, but did not inject IndexedDB failures or kill the app on a physical iPhone. The review therefore cannot establish that every interruption ordering is safe. No files were edited.