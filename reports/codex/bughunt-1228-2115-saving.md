STATUS: HANDLED by Claude Dec 28: items 1 to 3 are repeats on the open list (two copies of the app at once). Items 4 and 5 are new, read only and not reproduced; both added to the open list (reports/codex/open-bugs-1201.md). Item 4 needs two copies of the app plus a kill in the same instant. Item 5: the delete is written down durably before the toast (markDeleted, useSetEdits.ts:106) and a failed delete brings the set back with 'Could not delete that set', so no data is lost; whether a kill in those milliseconds leaves the set shown again is not checked.

I found five saving risks in the completed workout flows. The cross-context races are **source-traced but not reproduced**; their exact timing needs fault-injection tests. The earlier report about the disappearing draft-storage toast is fixed in this checkout and is not repeated.

1. **MAJOR — STILL OPEN, uncertain: Finish can omit a tapped set in another app context.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)

   Log marks the draft as submitted, but journal registration starts after a paint. If the IndexedDB draft mirror fails and another context finishes during that gap, Finish can miss the submission. The delayed Log then encounters an ended workout, so the tapped set is absent from the finished workout.

   **Fix:** Coordinate Log admission and Finish across contexts, including where Web Locks is unavailable. Under that coordination, verify that the workout is active and durably register the submitted payload before admitting the Log. If registration fails, retain and identify the unsaved values. Add a failed-mirror test that pauses before journal registration and finishes from another context.

2. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a submission’s recovery record.**  
   [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutSets.ts:125](/Users/rabah/projects/anygym/src/db/workoutSets.ts:125)

   Two contexts can submit different values under the same draft ID. Their journal writes share that ID, and a successful Log deletes the journal entry by ID. One submission can replace the other’s entry and then have that entry removed by the first commit. If the second values also failed to survive in a draft copy and iOS kills that context before conflict recovery, they can be lost.

   **Fix:** Give each submission its own operation ID and journal record, separate from the row ID. Delete only the matching operation when its payload commits or the user explicitly discards it. Test conflicting submissions with failed draft persistence and interrupted recovery.

3. **MAJOR — STILL OPEN, uncertain: Finish and Undo can hide the warning for memory-only values.**  
   [draftAutoRetry.ts:102](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:102), [draftAutoRetry.ts:144](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:144)

   If both stores refuse typed values and another context finishes the workout, automatic retry treats the workout as over and clears the unsaved warning. If Finish is then undone, the first context can still hold those values only in memory without a warning. An iOS kill can lose them.

   **Fix:** Keep the warning and values until they are durably stored or explicitly discarded, and resume safe retry when the workout reopens. Test failed storage followed by Finish, Undo and restart across two contexts.

4. **MAJOR — uncertain: One context can overwrite another’s newer draft mirror before it commits.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89), [drafts.ts:103](/Users/rabah/projects/anygym/src/lib/drafts.ts:103)

   While context A’s IndexedDB transaction is in progress, context B can synchronously put a newer draft in shared localStorage and queue its own IndexedDB write. A can then publish its older merged snapshot over B’s localStorage value. If the app is killed before B’s queued transaction commits, B’s input may be absent from both stores. B’s per-context generation check cannot see A’s publication.

   **Fix:** Coordinate draft publication across contexts and publish only a committed snapshot that has been checked against the current localStorage value. Preserve or merge newer local changes before replacing that value. Add a test that pauses A’s transaction, writes B’s draft, lets A publish, then terminates before B commits.

5. **MAJOR: Delete is reported before the deletion commits.**  
   [useSetEdits.ts:108](/Users/rabah/projects/anygym/src/screens/workout/useSetEdits.ts:108)

   The app hides the set and displays “Set deleted” before the IndexedDB delete completes. If iOS kills the app in that interval, the transaction can roll back and the set returns on reopening, despite the success message.

   **Fix:** Show a pending state while the delete is running and display “Set deleted” with Undo only after the transaction commits. On failure, keep the set visible and offer retry. Test termination or transaction abort between the tap and commit.

This was a read-only source review. I traced Log, Edit, Delete, Undo, Finish, update/reload guards and restart recovery, including failed-write paths. I did not inject failures, run the phone suite, or terminate the app on a physical iPhone, so the review cannot establish that every interruption ordering is safe. No files were edited.