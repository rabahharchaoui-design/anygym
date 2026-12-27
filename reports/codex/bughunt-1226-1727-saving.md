STATUS: HANDLED by Claude Dec 26 11:16 PM: nothing new. Crash screen and 3.125 lb wording are fixed on the held branch integ-1226 (Codex reads s4-run); unit rack is Codex job OBunitrack; the rest are product calls FOR G on PLAN or the two-context case, not reproduced.

1. **MAJOR — STILL OPEN: Crash recovery can erase a set or edit held only in memory.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37)

   If storage writes fail and a draft or correction remains only in memory, a later React render error shows “Your workout is saved.” Reload immediately destroys that remaining copy.

   **Exact fix:** Before reloading, wait for pending writes and check whether unresolved changes have a durable copy. If they do not, explain that the changes are unsaved and offer retry or a way to copy their values; reload only after they are durable or the user explicitly gives them up.

2. **MAJOR — STILL OPEN, not reproduced: A conflicting Log may be omitted at Finish.**  
   [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two app contexts can submit different values under the same draft ID. Recovery skips the journal entry when that ID is already committed, and Finish accepts the entry by ID without comparing its values. If the conflicting values survive only in the journal, Finish can delete them without saving them.

   **Exact fix:** Compare the journaled payload with the committed receipt using the existing fingerprint and lineage rules. Keep a mismatch as an unresolved submission, show its values before Finish, and require the user to save or explicitly discard it. Add a fault-injection test for conflicting submissions, loss or replacement of the draft mirror, recovery and Finish.

   **Uncertainty:** I could not establish that the journal-only state is reachable in normal use. Other orderings can preserve the values in the draft mirror or Finish’s pending snapshot. The related conflict-screen decision remains open.

3. **MAJOR — STILL OPEN, uncertain: Finish may miss a Log in another context when its mirror write fails.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)

   The row is marked before journal registration. If its mirror write fails and another context finishes before the journal is registered, Finish could miss the submitted set; the delayed Log would then encounter an ended workout.

   **Exact fix if reproduced:** Coordinate Log admission and Finish across contexts. Under that coordination, verify the workout is active and durably register the submitted payload before acknowledging it. If registration fails, retain the values and show that the set was not saved. Provide cross-context coordination when Web Locks is unavailable.

   **Uncertainty:** This narrow timing and failure case has not been reproduced. An earlier report records disagreement based on transaction-ordering tests, so it needs a targeted failed-mirror test before being treated as confirmed.

I reviewed the built Log, Edit, Delete, Undo, Finish, update and restart paths, including their failed-write handling. The earlier interrupted-Log warning and update-reload safeguards are present, so I have not repeated those fixed findings. This was a read-only source review: I did not inject IndexedDB failures or kill the app on a physical iPhone, and cannot claim that every interruption ordering is safe. No files were edited.