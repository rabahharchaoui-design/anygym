STATUS: HANDLED by Claude Dec 24 8:30 AM: one item, known: two app contexts logging different values under the same draft id. It is the SV5 design note in PLAN (the differing input is kept in Finish's pending snapshot and reachable through Undo); changing it means a conflict screen, which the owner declined before beta for restores (decision 14 of Dec 20). FOR G on the TF1 line; no code change.
1. **MAJOR — STILL OPEN: A conflicting Log can be omitted when another context has saved the same draft ID.**  
   [rowLog.ts:83](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:83), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two app contexts can submit different values for the same draft ID. During recovery, `adoptJournal` skips a journal entry if that ID is already committed; Finish likewise accepts a journal entry based on the existing ID without comparing its payload. If the differing submission survives only in that journal entry, Finish can omit it. The project notes also describe a related case where differing input is retained in Finish’s pending snapshot but is accessible only through Undo.

   **Exact fix:** Compare each journaled submission with the committed receipt using the existing fingerprint and lineage rules. Preserve a mismatch as a distinct unresolved submission, present it before Finish, and require the user to save it or explicitly discard it.

   **Uncertainty:** I have not reproduced the journal-only state. The draft mirror can preserve the differing input in other orderings, so this finding needs a fault-injection test covering two contexts, a conflicting journal entry, loss or failure of the corresponding mirror, and Finish.

I traced the built Log, Edit, Delete, Undo, Finish, update and restart paths, including their failed-write handling. Earlier reports’ missing return-time warning and unsafe takeover reload have since gained recovery safeguards, so I have not repeated those findings.

This was a read-only source review, not a physical iPhone or fault-injection test. It does not prove that every iOS termination or storage-failure ordering is safe. No files were edited.