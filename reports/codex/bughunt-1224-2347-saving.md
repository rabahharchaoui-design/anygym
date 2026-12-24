STATUS: HANDLED by Claude Dec 24 11:54 PM: one item, known and already answered on bughunt-1224-0650-saving.md: two app contexts logging different values under the same draft id (the SV5 design note). FOR G on the TF1 line; no code change before beta unless G asks for a conflict screen.
1. **MAJOR — STILL OPEN, not reproduced: A conflicting Log may be omitted when two app contexts use the same draft ID.**  
   [rowLog.ts:83](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:83), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   If two contexts submit different values for the same draft ID, journal recovery skips an entry when that ID is already committed. Finish also accepts a journal entry when a set or receipt with that ID exists, without comparing the journaled values. **If the differing input survives only in the journal**, Finish can delete that entry and save the workout without that submission.

   **Exact fix:** Compare each journaled payload with the committed receipt using the existing fingerprint and lineage rules. Preserve a mismatch as a distinct unresolved submission, show it before Finish, and require the user to save or explicitly discard it.

   **Uncertainty:** I could not establish from source alone that the journal-only state is reachable in normal operation. The draft mirror can retain the differing values in other orderings. A fault-injection test should cover conflicting submissions, loss or replacement of the corresponding mirror row, recovery, and Finish. The latest prior report records this as a known issue and an owner decision to defer the related conflict UI.

I reviewed the built Log, Edit, Delete, Undo, Finish, update and restart paths, including failed-write handling. The previously reported missing warning after an interrupted Log and unsafe update-recovery reload have since gained safeguards, so I have not repeated them.

This was a read-only source review at `61ebfaed`; I did not inject IndexedDB failures or test an iOS termination on a physical iPhone. It does not prove that every interruption ordering is safe. No files were edited.