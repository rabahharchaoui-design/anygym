I found **eight issues** in completed features. All were reported previously and remain **STILL OPEN** in the source reviewed. The first two depend on overlapping app contexts; the recovery and read-error cases depend on interrupted or failed storage operations.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A Log submission is marked locally before its durable registration, which does not use Finish’s session lock. If another context finishes in that interval, the workout can be saved without the set; the delayed Log then finds an ended workout. This is a source-level race, not a fresh device reproduction.  
   **Fix:** Register the submission durably under the same session lock as Finish, checking that the workout is active. Have Finish refuse unresolved registrations and retain them for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept different values as proof that a submission was saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish considers a submitted draft resolved if *any* set or receipt has its ID. If two contexts submit different values under that ID, one receipt can let Finish proceed while the other input remains unsaved.  
   **Fix:** Compare the submitted payload fingerprint with the saved set or receipt using the existing conflict and lineage rules. Keep mismatched or unknown payloads unresolved and available for retry.

3. **MAJOR — STILL OPEN: An interrupted Log returns as an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If iOS kills the app after a submission is journaled but before it commits, recovery preserves its values without telling the lifter that the earlier Log needs retrying. The set is absent from history unless retried; Finish does separately detect unresolved submissions.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit.

4. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read failure.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   A failed live read sets `ready` but also sets `error`. This code checks only `ready`, so a failed profile read can produce suggestions with an empty “Go easy on” list. The user may be offered an exercise they asked the app to avoid.  
   **Fix:** Check both profile and training read errors, suppress suggestions while either required read has failed, and provide a Retry action.

5. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:16](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:16)  
   Exercise photos are excluded from precaching, and the background warmer covers the current plan and its permanent substitutions. A Quick exercise outside that plan may have no demo in a basement, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make all eligible demo frames available offline after the first load, and test an unseen Quick exercise outside the current plan after disconnecting. The separate offline-demo build report describes work in progress; it is not present in the source reviewed.

6. **MINOR — STILL OPEN: Rapidly logging the last two sets can miss the completion prompt.**  
   [useAfterSet.ts:33](/Users/rabah/projects/anygym/src/screens/workout/useAfterSet.ts:33), [useLogRow.ts:65](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:65)  
   If both rows are submitted before the first delayed write completes, their callbacks can use the same captured `w.done` count. Both sets can save, yet neither callback recognizes the exercise as complete; the rest decision can also use the wrong count.  
   **Fix:** Calculate post-save progress from the current committed sets after each write, rather than from the render captured when Log was tapped.

7. **MINOR — STILL OPEN: Retrying a set and undoing a deletion can give two sets the same order.**  
   [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58), [workoutDelete.ts:78](/Users/rabah/projects/anygym/src/db/workoutDelete.ts:78)  
   Retry placement considers saved sets but omits orders reserved by deleted sets awaiting Undo. The retry can take a reserved order, then Undo restores the deleted set at that same order. Both survive, but display and “last time” ordering can be wrong.  
   **Fix:** Include outstanding tombstone orders when choosing the retry’s insertion point in the same transaction, preserving tap order.

8. **MINOR — STILL OPEN: Finish can name the wrong best set.**  
   [ExerciseList.tsx:38](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:38), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The set count includes drop sets, but the best-set selector excludes them whenever a normal work set exists. For example, a 50 lb × 8 work set and a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

This was a read-only source review. I did not run failure-injection tests or reproduce the races, offline behavior, or iOS termination on a physical iPhone. The required status helper could not write its log in the read-only environment. No files were edited.