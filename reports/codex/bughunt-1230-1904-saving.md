STATUS: HANDLED by Claude Dec 30 9:14 PM: seven repeats, none new; all on open-bugs-1201.md (journal slot change deferred to v1.1, Undo window at Finish is PLAN question 19, stale 'Keep it deleted' is by design, the rest unreproduced races or MINOR).

The current checkout has **seven still-open save and undo risks**. One conflicting-Log sequence was previously reproduced at the database level; the other cross-copy races below remain unverified. Findings are ordered by impact.

1. **MAJOR — STILL OPEN: Conflicting Logs can lose one submitted set.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:128](/Users/rabah/projects/anygym/src/db/workoutSets.ts:128)  
   Two copies can submit different values for the same row. They share one journal key, and the successful Log deletes that key. If the other copy is killed before its conflict recovery, its submitted values can disappear without notice. A previous tester reproduced this at the database level; no failed storage write is required.  
   **Fix:** Give each submission a unique operation ID and journal entry, separate from the row ID. Remove only the entry for the operation that committed or was explicitly discarded. Test both commit orders and termination before conflict recovery.

2. **MAJOR — STILL OPEN: Finish can end an active Delete Undo window.**  
   [useFinishAsk.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:54), [workoutFinish.ts:138](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Delete a set while other sets remain, then Finish within five seconds. Finish removes the tombstone and the finish screen has no Undo for that deletion, even though the offered Undo window had not expired. A fix exists on a held branch; it is not in this checkout.  
   **Fix:** Hold live deletions before Finish and ask whether to restore them or keep them deleted. If the user continues the workout, re-offer Undo.

3. **MAJOR — STILL OPEN, unverified: A tapped set can be omitted by Finish in another copy after a failed draft write.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the row before its journal write begins. If the IndexedDB draft write fails and another copy finishes during that interval, Finish can see neither a durable submission nor a journal entry. The delayed Log then encounters an ended workout; a kill can lose the memory-only values.  
   **Fix:** Coordinate Log admission and Finish across copies, including when Web Locks is unavailable. Durably register each submission before accepting it, or retain it as visibly unsaved; make Finish account for that registration. Add a two-copy failure-injection test.

4. **MAJOR — STILL OPEN, unverified: An older snapshot can overwrite newer typing before an iOS kill.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89), [drafts.ts:108](/Users/rabah/projects/anygym/src/lib/drafts.ts:108)  
   One copy can publish an older IndexedDB snapshot over another copy’s newer localStorage draft while the latter’s database write is waiting. If iOS kills the newer copy before that write commits, the newer values may be absent from both stores.  
   **Fix:** Coordinate snapshot publication across copies and replace localStorage only if it still matches the version observed by the transaction; preserve or merge intervening changes. Test termination between publication and the newer commit.

5. **MAJOR — STILL OPEN: A stale “Keep it deleted” answer can remove a restored set in another copy.**  
   [sessionRecovery.ts:119](/Users/rabah/projects/anygym/src/screens/workout/sessionRecovery.ts:119), [tombstones.ts:163](/Users/rabah/projects/anygym/src/db/tombstones.ts:163)  
   If Undo fails in copy A, copy B restores the set, and the user then answers A’s still-open question with “Keep it deleted,” A can remove the restored set. This was reproduced at the database level and is currently treated as the newest answer winning; the stale sheet makes that outcome easy to misunderstand.  
   **Fix:** Record the identity of each restore attempt and make cancellation conditional on it. Close or refresh a stale question when another copy explicitly restores the set, and report that it is back.

6. **MAJOR — STILL OPEN, unverified: Update takeover can make a workout’s later screens unavailable.**  
   [pwaUpdate.ts:67](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67), [pwaUpdate.ts:137](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   A workout can start between the last idle check and service-worker activation. Reload is then deferred, but the new worker can have removed files needed by the old page. A later lazy-loaded screen, potentially Finish, can fail offline. The app has recovery handling, but this ordering has not been reproduced in this review.  
   **Fix:** Coordinate workout admission with update activation and retain old-version assets until existing clients have transitioned. Test offline activation concurrent with workout start and navigation to an unfetched screen.

7. **MINOR — STILL OPEN: A legacy saved set can return as an extra pending row.**  
   [reconcileRows.ts:47](/Users/rabah/projects/anygym/src/lib/reconcileRows.ts:47)  
   For a set logged before receipts included fingerprints and edited afterward, an old submitted draft may no longer be provably identical to the saved set. Recovery keeps it as a new pending row; logging it can duplicate work.  
   **Fix:** Preserve immutable original submission evidence where it can be established. Otherwise label the recovered row as potentially already logged and require resolution before logging it.

This was a **read-only source review** of the built paths and earlier reports, including Log, edit journaling, Delete, Undo, Finish, restart recovery and update takeover. I did not run fault-injection tests or test an iOS kill on a phone, so the unverified races should not be treated as reproduced. The earlier Discard-and-Undo timer finding is omitted because the current checkout contains its hold fix. No files were edited.