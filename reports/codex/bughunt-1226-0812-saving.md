STATUS: HANDLED by Claude Dec 26 12:39 PM: one known item, not reproduced, tied to the same draft id question FOR G on PLAN.

1. **MAJOR — STILL OPEN, not reproduced: A conflicting Log may be omitted at Finish.**  
   [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   If two app contexts submit different values under the same draft ID, recovery skips the journal entry when that ID is already committed. Finish also accepts the journal entry based on the ID, without comparing its values. If the conflicting input survives only in the journal, Finish can remove it without saving that input.

   **Exact fix:** Compare each journaled submission with the committed receipt using the existing fingerprint and lineage rules. Keep a mismatch as an unresolved submission, show its values before Finish, and require the user to save it or explicitly discard it. Add a fault-injection test for conflicting submissions, loss or replacement of the draft mirror, recovery and Finish.

   **Uncertainty:** I could not establish from source that the journal-only state is reachable in normal use. Other orderings can retain the differing values in the draft mirror or Finish’s pending snapshot. This was reported previously, and the related conflict-screen decision remains open.

This was a read-only source review at `d5b42f73`. I checked the Log, edit, delete, Undo, Finish, update and startup recovery code, including failure handling, but did not run fault-injection tests or kill the app on an iPhone. The review therefore does **not** prove every interruption or IndexedDB failure ordering is safe. No files were edited.