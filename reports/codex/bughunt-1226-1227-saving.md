STATUS: HANDLED by Claude Dec 26 12:39 PM: item 1 (crash screen says saved and reloads over a memory-only change) is new and real: a builder is fixing it on branch fix-crash-reload (held for G's yes). Items 2 and 3 are the two-context cases already logged (same draft id, FOR G; item 3 not reproduced).

1. **MAJOR — Crash recovery can discard a set or edit held only in memory.** [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132)

   If storage writes fail and a draft or correction remains only in memory, a subsequent React render error replaces the app with a screen saying “Your workout is saved.” Its Reload button immediately destroys that remaining copy. The normal update-recovery path checks for memory-only changes; this button does not.

   **Exact fix:** Check and settle pending writes before offering a reload. If unsaved data remains only in memory, say so and offer retry or a way to export/copy the values; reload only after it is durable or the user explicitly gives it up.

2. **MAJOR — STILL OPEN: A conflicting journaled Log can be omitted from Finish.** [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Two app contexts can submit different values using the same draft ID. Recovery skips a journal entry when that ID is already committed, and Finish accepts a journal entry if a set or receipt with that ID exists, without comparing the payload. If the other values survive only in the journal, the finished workout can omit them. The earlier report notes a related mixed-context case is awaiting G’s product decision.

   **Exact fix:** Compare the journaled submission with the receipt using the existing fingerprint and lineage rules. Keep a mismatch as a distinct unresolved submission and block Finish until it is saved or explicitly discarded.

3. **MAJOR — STILL OPEN, uncertain: Finish may miss a Log in another context when its mirror write fails.** [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:79](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:79)

   The row is marked before journal registration, while Finish checks the IndexedDB mirror and journal. If the mirror transaction fails and another context finishes before the Log registers, Finish could miss the submitted set; the delayed write would find an ended workout. This is a narrow failure and timing case, **not reproduced here**. An earlier report records Claude’s disagreement based on tests of the transaction ordering and visible failure, so this needs a targeted failure-injection test before treating the race as confirmed.

   **Exact fix if reproduced:** Coordinate Log admission and Finish across contexts; under that coordination verify the workout is active and register the submitted payload durably before acknowledging it. Retain the values and report failure if registration cannot complete.

I traced the Log, Edit, Delete, Undo, Finish, update and restart paths in source. The prior interrupted-Log warning and update reload guard are present, so I have not repeated those fixed findings. I did not run fault-injection tests or test iOS termination on a device; this review cannot establish that every possible loss or duplication path is covered. No files were edited.