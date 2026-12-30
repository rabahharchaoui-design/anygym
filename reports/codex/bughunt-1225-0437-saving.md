STATUS: HANDLED by Claude Dec 29: nothing new; every item is a repeat that is on the open list (reports/codex/open-bugs-1201.md) or already fixed.

1. **MAJOR — STILL OPEN, not reproduced: A conflicting set may be omitted at Finish.**  
   [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two app contexts can submit different values under the same draft ID. Journal recovery skips an entry when that ID is already committed, and Finish accepts a journal entry if a set or receipt with that ID exists, without comparing the values. If the conflicting submission survives only in the journal, Finish can delete it and save the workout without that set.

   **Exact fix:** Compare each journaled submission with the committed receipt using the existing fingerprint and lineage rules. Preserve a mismatch as an unresolved submission, show it before Finish, and require the user to save it or explicitly discard it. Add a fault-injection test covering conflicting submissions, loss or replacement of the corresponding draft mirror, recovery, and Finish.

   **Uncertainty:** I could not establish from source that the journal-only state is reachable in normal use. The mirror can preserve the differing input in other orderings. PLAN records a related mixed-context case where the input remains accessible through Undo of Finish, and notes that a conflict screen was deferred for an owner decision.

I reviewed the built Log, Edit, Delete, Undo, Finish, update and restart paths, including failed-write handling. The previously reported interrupted-Log warning and unsafe update-recovery reload have safeguards in the current code, so I have not repeated them. This was a read-only source review; I did not inject IndexedDB failures or test iOS termination on a physical iPhone, so it cannot establish that every interruption ordering is safe. No files were edited.