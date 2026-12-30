STATUS: HANDLED by Claude Dec 30: nothing new. Item 2 is fixed on s4-run since Dec 29 (fix-discard-hold; tests/discard-hold.spec.ts runs that exact sequence, 96 of 96); item 1 is on the held branch fix-ask-leftovers-2 (PLAN question 19); the rest are on the open list.

The audit found **three previously reported data-loss risks that remain open**, plus three narrower, unverified races. The worst cases involve Finish or a stale Undo decision removing a set the user may still expect to recover.

1. **MAJOR — STILL OPEN: Finish removes a set while its Undo offer is still active.**  
   [useFinish.ts](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:103), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Log two sets, delete one, and finish within its five-second Undo window. Finish closes the delete manager and removes the tombstone, leaving no way to restore that set from the finish screen. The open-bugs report says a fix exists on a held branch, but it is not in this checkout.  
   **Fix:** Before Finish commits, hold every live delete and ask whether to restore it or keep it deleted. If the user continues the workout, restore the Undo offer.

2. **MAJOR — STILL OPEN: Undoing a discarded workout can leave out its recently deleted set.**  
   [useFinishAsk.ts](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:61), [discard.ts](/Users/rabah/projects/anygym/src/db/discard.ts:82)  
   Delete the only set, open “Discard workout?” during its Undo window, leave the question open beyond five seconds, discard, then undo the discard. The maintained open-bugs report records this as reproduced: the workout returns without the set. The current code has a hold-and-release path, so this needs an end-to-end regression check against that exact sequence.  
   **Fix:** Keep the delete record held through the discard transaction and include it in the discard receipt; release the hold only when the question is cancelled or the discard is resolved.

3. **MAJOR — STILL OPEN: A stale “Keep it deleted” can remove a set restored in another copy.**  
   [sessionRecovery.ts](/Users/rabah/projects/anygym/src/screens/workout/sessionRecovery.ts:72), [tombstones.ts](/Users/rabah/projects/anygym/src/db/tombstones.ts:163)  
   In copy A, Undo fails and its unresolved-Undo sheet opens. Copy B restores the set; A then chooses “Keep it deleted.” The cancellation recognizes the original deletion token and can delete B’s restored set. This is a code-review finding, not a reproduced result.  
   **Fix:** Record the identity of the restore attempt and condition cancellation on that identity. Reject a stale cancellation when another copy restored the set, and tell the user it is back.

4. **MAJOR — STILL OPEN, uncertain: A failed draft write can let another copy finish before a submitted set is registered.**  
   [useLogRow.ts](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [workoutFinish.ts](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Log marks the row submitted before the delayed journal write. If the draft’s IndexedDB write fails, a Finish in another copy can potentially see neither the submitted draft nor the journal and finish without the set. The existing cross-context test establishes the normal transaction ordering, but does not establish safety when that draft write fails. I have not reproduced this failure sequence.  
   **Fix:** Coordinate submission registration and Finish across copies. Finish must see a durable submission or the Log action must remain visibly unaccepted when registration fails. Add a failure-injection test for the draft write followed by Finish.

5. **MAJOR — STILL OPEN, uncertain: A stale draft snapshot can overwrite newer typing before an iOS kill.**  
   [drafts.ts](/Users/rabah/projects/anygym/src/lib/drafts.ts:89)  
   With two copies open, one can publish an older merged snapshot to localStorage while the other copy’s newer IndexedDB transaction is pending. If iOS kills the app before the newer transaction commits, the newer values may be absent from both stores. This remains a code-read finding; it needs reproduction.  
   **Fix:** Serialize snapshot publication across contexts and publish only a committed, version-checked snapshot. Test termination between localStorage publication and IndexedDB commit.

6. **MAJOR — STILL OPEN, uncertain: Update takeover can interrupt a newly started workout.**  
   [pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:67)  
   A workout can start after the final idle check but before the new service worker takes over. The page then defers reload because the workout is active, but old cached assets may already have been removed. A later lazy-loaded screen can fail; the app has a retry/reload recovery path, but this race has not been reproduced here.  
   **Fix:** Coordinate workout admission with update activation, and retain old-version assets until existing clients transition safely. Test an offline takeover concurrent with workout start.

7. **MINOR — STILL OPEN: A memory-only draft can lose its unsaved warning after Finish and Undo in another copy.**  
   [draftAutoRetry.ts](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106)  
   When storage has refused a draft, a retry that sees the workout ended calls `draftsSettled`. If another copy then undoes Finish, the first copy can retain a memory-only value without the warning that a kill would lose it. This earlier finding has not been reproduced here.  
   **Fix:** Keep the dirty state until the value is durably saved or explicitly discarded. Revalidate dirty drafts and restore the warning when a workout reopens.

The review was read-only; I made no changes and did not run fault-injection or iPhone tests. The required status command attempted to write a log, which the read-only sandbox blocked. Prior reports and the maintained open-bugs list were checked against the current code; fixed findings are omitted.