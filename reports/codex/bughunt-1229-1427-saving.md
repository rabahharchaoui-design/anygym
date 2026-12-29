STATUS: HANDLED by Claude Dec 29: nothing new; the same seven items as hunt 1229-1224. Item 1 is fixed on the held branch fix-ask-leftovers-2 (PLAN question 19 for G); the other six are on the open list (reports/codex/open-bugs-1201.md).

## Findings

1. **MAJOR — STILL OPEN: Finish ends a live Undo window.**  
   [useFinish.ts](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:103), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Log two sets, delete one, then Finish within the five-second Undo window. Finish closes the delete manager and removes the tombstone; the finish screen offers no Undo for that set. The deleted set is permanently absent even though its Undo window was still open. The earlier report says a fix was built but held for a product decision.  
   **Fix:** Before finishing, ask whether to bring back or keep deleted every set with a live Undo offer. Preserve or re-offer the Undo if the user chooses to keep working.

2. **MAJOR — STILL OPEN: Discard Undo can restore the workout without its recently deleted set.**  
   [useFinishAsk.ts](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:57), [discard.ts](/Users/rabah/projects/anygym/src/db/discard.ts:80)  
   Delete the only set, open “Discard workout?” during its Undo window, leave the question open past five seconds, then discard and undo the discard. The delete timer can remove the tombstone while the question is open, so Undo restores the workout without the set. The prior report says this was reproduced.  
   **Fix:** Hold the relevant delete records while the discard question is open and include them in the discard receipt, or require an explicit decision on those sets before discarding. Release the hold if the question is cancelled.

3. **MAJOR — STILL OPEN: A failed Undo can delete a set restored in another copy.**  
   [sessionRecovery.ts](/Users/rabah/projects/anygym/src/screens/workout/sessionRecovery.ts:72), [tombstones.ts](/Users/rabah/projects/anygym/src/db/tombstones.ts:160)  
   In copy A, an Undo fails and the “Undo did not finish” sheet appears. If copy B brings the set back, then A chooses “Keep it deleted,” A can delete B’s restored set. This is a narrow two-copy case identified by code review in the earlier report; I did not reproduce it.  
   **Fix:** Record which attempt restored the set and make cancellation conditional on that identity. If another copy restored it, refuse the stale cancellation and tell A the set is back.

4. **MAJOR — STILL OPEN, uncertain: A submitted set can be omitted by Finish in another copy.**  
   [useLogRow.ts](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:120)  
   If the draft mirror write fails, copy A can mark a row submitted before its journal write starts. A Finish in copy B during that interval may find neither durable record and end the workout; A’s later Log then encounters an ended workout. The prior report marks this as unverified, and I did not reproduce the timing.  
   **Fix:** Coordinate submission registration and Finish across app contexts under the same session lock. Finish must either see a durable submission or prevent the submission from being accepted; show an unsaved error if registration cannot be persisted.

5. **MAJOR — STILL OPEN, uncertain: A stale draft can overwrite newer typing before an iOS kill.**  
   [drafts.ts](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   With two copies open, one copy can publish an older merged snapshot to localStorage while the other copy’s newer IndexedDB transaction is still pending. If iOS kills the app before that transaction commits, the newer typed values may be in neither store. The earlier report identifies this as a code-read finding, not a reproduction.  
   **Fix:** Serialize publication across contexts and publish only a committed, version-checked snapshot. Preserve a newer local draft until its own durable write commits; test a kill between localStorage publication and IndexedDB commit.

6. **MAJOR — STILL OPEN: An update takeover can leave the active workout using missing files.**  
   [pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   If a workout starts between the idle check and service-worker takeover, the new worker can remove old cached files while the old page defers reload because a workout is now active. A later lazy-loaded screen, including Finish, can fail to load. This is an earlier code-read finding; I did not reproduce the race.  
   **Fix:** Coordinate workout start and update activation so activation cannot begin once a start has been admitted, and retain the old version’s assets until existing clients have safely transitioned. Test offline takeover during workout start.

7. **MINOR — STILL OPEN: Failed draft storage can suppress its warning after another copy finishes and undoes Finish.**  
   [draftAutoRetry.ts](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106)  
   If a draft is only in memory after a storage failure, a retry that observes the workout ended calls `draftsSettled`. If another copy subsequently undoes Finish, the first copy can have a memory-only value without the “not saved yet” warning. The earlier report identifies this as open; I did not reproduce it.  
   **Fix:** Keep the dirty state until the value is durably stored or explicitly discarded. On reopening a workout, revalidate dirty rows and restore the warning and retry path.

This was a read-only code review against the current `s4-run` checkout and the prior reports, including the maintained open-bugs report. I did not run fault-injection or iPhone WebKit tests: the repository’s required status script attempted to write a log and was blocked by the read-only sandbox. The unverified races above need reproduction before being treated as confirmed. Earlier reports for the Finish receipt-value check, restored-set ordering, and the update’s initial activity-read order are fixed in the current code, so I have not repeated them as findings.