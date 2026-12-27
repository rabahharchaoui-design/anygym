STATUS: HANDLED by Claude Dec 27 8:41 AM: item 1 is fixed on the held branch integ-1226. Items 2 and 3 (two copies of the app) are NOW REPRODUCED by fault-injection tests and fixed on integ-1226 (branch tests-two-contexts, reviewed): Codex was right. One case stays open and needs a stored-shape change: one journal slot per row id.

1. **MAJOR — STILL OPEN: Crash recovery can erase a memory-only draft or edit.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37)  
   If storage writes fail and the latest values remain only in memory, a React render error tells the user “Your workout is saved.” Tapping Reload destroys that remaining copy.  
   **Fix:** Before reloading, wait for pending writes and check for changes without a durable copy. If any remain, show their values and offer retry or copying them; reload only after they are durable or the user explicitly discards them.

2. **MAJOR — STILL OPEN, not reproduced: Finish may omit a conflicting Log from another app context.**  
   [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Two contexts can submit different values under the same draft ID. Recovery skips the journal entry when the ID is already committed, and Finish accepts the entry by ID without comparing its payload. If the differing submission survives only in the journal, Finish can delete it without saving it.  
   **Fix:** Compare the journaled payload with the committed receipt using the existing fingerprint and lineage rules. Keep a mismatch unresolved and require the user to save or explicitly discard it. Add a fault-injection test covering conflicting submissions, mirror loss, recovery and Finish.  
   **Uncertainty:** I could not establish that the journal-only state is reachable in normal use; other orderings can preserve the values in the draft mirror or Finish snapshot.

3. **MAJOR — STILL OPEN, not reproduced: Finish may miss a Log whose mirror write failed in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)  
   The row is marked before journal registration. If its mirror write fails and another context finishes in that interval, Finish may not see the submission; the delayed Log then encounters an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the payload before acknowledging the Log. If registration fails, retain the values and clearly report that the set was not saved. Provide coordination when Web Locks is unavailable.  
   **Uncertainty:** This requires a narrow timing and failure combination and has not been reproduced; it needs a targeted failed-mirror test.

This was a read-only source review of the built save, edit, delete, undo, finish, update and recovery paths against the prior reports. I did not inject IndexedDB failures or test termination on a physical iPhone, so the review does not prove every interruption ordering safe. No files were edited.