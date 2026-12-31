STATUS: HANDLED by Claude Dec 31 10:36 AM: five repeats marked STILL OPEN by the report itself, none new; all on open-bugs-1201.md (journal slot change deferred to v1.1, the rest unreproduced races or MINOR).

At checkout `ded8421d`, I found **one previously reproduced set-loss issue and four other still-open risks** in the built save and recovery flows. The remaining races are source-review findings, not reproduced in this review. All involve two open copies of the app or unusual update timing.

1. **MAJOR — STILL OPEN: Conflicting Logs can lose a submitted set.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:128](/Users/rabah/projects/anygym/src/db/workoutSets.ts:128)  
   Two app copies can submit different values for the same draft ID. Both use that ID for the journal entry, and the successful Log deletes it. If the other copy is killed before it recovers the conflict, its submitted values can disappear. An earlier report records a database-level reproduction.  
   **Fix:** Give each submission a unique operation ID, separate from the draft ID. Journal and remove entries by operation ID, and retain each conflicting payload until it commits or the user discards it.

2. **MAJOR — STILL OPEN, unverified: Finish in another copy can miss a checked set when its draft write fails.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   The row is marked submitted before journal registration, which waits until after a paint. If its durable draft write fails and another copy finishes during that gap, Finish may see neither the submission nor its journal entry. The delayed Log then finds an ended workout; killing the first copy can lose the memory-only values.  
   **Fix:** Coordinate Log admission and Finish across copies. Establish a durable submission under that coordination before treating the check as accepted; if storage refuses it, keep the row visibly unsaved and prevent Finish from silently omitting it. Add a two-copy test with a failed draft write and delayed journal registration.

3. **MAJOR — STILL OPEN, unverified: An older draft snapshot can overwrite newer typing before a kill.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89), [drafts.ts:108](/Users/rabah/projects/anygym/src/lib/drafts.ts:108)  
   One copy can publish its older IndexedDB snapshot to localStorage after another copy has put newer typing there but before the latter’s IndexedDB write commits. If iOS kills the newer copy in that interval, the newer input may be absent from both stores.  
   **Fix:** Coordinate snapshot publication across copies and publish only if localStorage still matches the version observed by the transaction. Preserve competing dirty rows. Test termination between the older publication and the newer commit.

4. **MAJOR — STILL OPEN, unverified: An update can make a later workout screen unavailable.**  
   [pwaUpdate.ts:67](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67), [pwaUpdate.ts:137](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   A workout can start after the final idle check but before a new service worker takes over. Reload is then deferred, while the old page’s unfetched assets may already have been removed. A later lazy-loaded screen can fail, particularly offline. The code has recovery handling, but I did not reproduce this timing.  
   **Fix:** Coordinate workout admission with update activation and retain assets needed by existing clients until they transition. Test an offline takeover concurrent with starting a workout and opening an unfetched screen.

5. **MINOR — STILL OPEN: A legacy set can return as an extra pending row.**  
   [reconcileRows.ts:47](/Users/rabah/projects/anygym/src/lib/reconcileRows.ts:47)  
   For a set logged before receipts included fingerprints and edited afterward, an old submitted draft may no longer be provably identical to the saved set. Recovery keeps it as another pending row; logging that row can duplicate the work.  
   **Fix:** Preserve original submission evidence where it can be established. Otherwise identify the recovered row as potentially already logged and require the user to resolve it before logging it again.

I traced Log, edit journaling, Delete, Undo, Finish, restart recovery, failed writes, and update handling. The earlier Finish-during-Undo-window and stale “Keep it deleted” findings are recorded as fixed on the current branch, so I have not repeated them. This was a read-only source review: I did not run fault-injection tests or test a physical iPhone kill. No files were edited.