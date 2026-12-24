STATUS: HANDLED by Claude Dec 25 3:32 AM: one known item (two app contexts, same draft id: the SV5 design note), answered on bughunt-1224-0650-saving.md; FOR G, no code change.
1. **MAJOR — STILL OPEN, not reproduced: A conflicting Log may be omitted at Finish.**  
   [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two app contexts can submit different values under the same draft ID. Recovery skips a journal entry when that ID is already committed, and Finish accepts the entry if a set or receipt with that ID exists, without comparing the values. If the differing submission survives only in the journal, Finish can remove the journal entry and save the workout without that set.

   **Exact fix:** Compare each journaled submission with the committed receipt using the existing fingerprint and lineage rules. Preserve a mismatch as a distinct unresolved submission, show it before Finish, and require the user to save it or explicitly discard it. Add a fault-injection test covering conflicting submissions, loss or replacement of the corresponding draft mirror, recovery, and Finish.

   **Uncertainty:** I could not establish that the journal-only state is reachable in normal use. Other orderings can retain the differing values in the draft mirror. The earlier report records this as a known issue, with the related conflict UI deferred for an owner decision.

I reviewed the built Log, Edit, Delete, Undo, Finish, update, and restart paths, including their failed-write handling. The previously reported interrupted-Log warning and unsafe update-recovery reload have safeguards in the current code, so I have not repeated them.

This was a read-only source review at `c7cec714`. I did not run fault-injection tests or terminate the app on a physical iPhone, so this does not prove every interruption or storage-failure ordering safe. No files were edited.