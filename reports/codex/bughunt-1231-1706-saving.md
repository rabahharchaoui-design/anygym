STATUS: HANDLED by Claude Dec 31 9:35 PM: all six are repeats marked STILL OPEN by the hunt itself and already in reports/codex/open-bugs-1201.md (two-copy items deferred with the journal-slot change, v1.1). Nothing new to build before the beta.

I found **six still-open risks** in the built save and recovery flows. One conflicting-Log sequence and the stale Undo decision were reproduced at the database level in earlier reviews; the other cross-copy races remain unverified. Findings are ordered by impact.

1. **MAJOR — STILL OPEN: Conflicting Logs can lose a submitted set.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:128](/Users/rabah/projects/anygym/src/db/workoutSets.ts:128)  
   Two open copies can submit different values for the same draft. Both use the draft ID as their journal key; the successful Log deletes that entry. If the other copy is killed before it recovers the conflict, its submitted values can disappear. An earlier tester reproduced this at the database level.  
   **Exact fix:** Give each Log submission its own operation ID and journal entry, separate from the draft ID. Remove only the entry for the operation that committed or was explicitly discarded. Test both commit orders and a kill before conflict recovery.

2. **MAJOR — STILL OPEN, unverified: A checked set can be omitted by Finish after a failed draft write.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   The row is marked submitted before journal registration, which waits until after a paint. If its IndexedDB draft write fails and another copy finishes in that gap, Finish can see neither the submission nor its journal entry. The delayed Log then encounters an ended workout; a kill can lose values held only in the first copy.  
   **Exact fix:** Coordinate Log admission and Finish across copies. Establish a durable submission under that coordination before treating the check as accepted; if storage refuses it, keep the row visibly unsaved and prevent Finish from silently omitting it. Test with a failed draft write and delayed journal registration.

3. **MAJOR — STILL OPEN, unverified: An older draft snapshot can overwrite newer input before an iOS kill.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89), [drafts.ts:108](/Users/rabah/projects/anygym/src/lib/drafts.ts:108)  
   One copy can publish an older IndexedDB snapshot to localStorage after another copy has written newer typing there but before the latter’s database write commits. If iOS kills the newer copy in that interval, the newer values may be absent from both stores.  
   **Exact fix:** Coordinate snapshot publication across copies and publish only if localStorage still matches the version observed by the transaction. Preserve competing dirty rows. Test termination between the older publication and the newer commit.

4. **MAJOR — STILL OPEN: A stale “Keep it deleted” answer can remove a set restored in another copy.**  
   [sessionRecovery.ts:129](/Users/rabah/projects/anygym/src/screens/workout/sessionRecovery.ts:129), [tombstones.ts:163](/Users/rabah/projects/anygym/src/db/tombstones.ts:163)  
   If Undo fails in copy A, copy B restores the set, and the user then answers A’s still-open question with “Keep it deleted,” A can remove the restored set. The earlier database-level reproduction is tracked as intentional last-answer-wins behavior, but the stale question does not tell the user that another copy restored it.  
   **Exact fix:** Record the identity of each restore attempt and make cancellation conditional on it. Reject or refresh A’s stale question after a later explicit restore, and tell the user the set is back.

5. **MAJOR — STILL OPEN, unverified: An update can make a later workout screen unavailable.**  
   [pwaUpdate.ts:67](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67), [pwaUpdate.ts:137](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   A workout can start after the final idle check but before a new service worker takes over. Reload is then deferred, while assets required by the old page may already have been removed. A later lazy-loaded screen can fail, particularly offline. Recovery handling exists, but this timing has not been reproduced.  
   **Exact fix:** Coordinate workout admission with update activation and retain assets needed by existing clients until they transition. Test offline takeover concurrent with starting a workout and opening an unfetched screen.

6. **MINOR — STILL OPEN: A legacy saved set can return as an extra pending row.**  
   [reconcileRows.ts:47](/Users/rabah/projects/anygym/src/lib/reconcileRows.ts:47)  
   For a set logged before receipts included fingerprints and edited afterward, an old submitted draft may no longer be provably identical to the saved set. Recovery keeps it as another pending row; logging that row can duplicate the work.  
   **Exact fix:** Preserve immutable original submission evidence where it can be established. Otherwise label the recovered row as potentially already logged and require the user to resolve it before logging it again.

This was a **read-only source review** of Log, edit journaling, Delete, Undo, Finish, restart recovery, failed writes, and update takeover. The earlier Finish-during-Undo-window and discard-hold fixes are present, so I have not repeated those findings. I did not run fault-injection tests or test an iOS kill on a physical phone; the unverified races need targeted execution tests. No files were edited.