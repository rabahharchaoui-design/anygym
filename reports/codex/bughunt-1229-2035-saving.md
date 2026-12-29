STATUS: HANDLED by Claude Dec 29: nothing new; item 1 is fixed on the held branch fix-ask-leftovers-2 (PLAN question 19), the other seven are on the open list (reports/codex/open-bugs-1201.md).

The current checkout has **eight still-open findings** relevant to saving and undo. The cross-context races are source-traced but unverified; I have marked them uncertain.

1. **MAJOR — STILL OPEN: Finish ends a live Undo window.**  
   [useFinish.ts:113](/Users/rabah/projects/anygym/src/screens/workout/useFinish.ts:113), [workoutFinish.ts:138](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:138)  
   Log two sets, delete one, and finish within its five-second Undo window. Finish closes the delete manager and removes the tombstone; the finish screen offers no way to restore the set.  
   **Fix:** Before Finish, ask whether to restore or keep deleted each set whose Undo window is still open. If the user keeps working, preserve or re-offer Undo.

2. **MAJOR — STILL OPEN, uncertain: A failed Undo can delete a set restored in another copy.**  
   [sessionRecovery.ts:119](/Users/rabah/projects/anygym/src/screens/workout/sessionRecovery.ts:119), [tombstones.ts:162](/Users/rabah/projects/anygym/src/db/tombstones.ts:162)  
   If Undo fails in copy A, copy B restores the set, and the user then chooses “Keep it deleted” in A, the cancellation can remove B’s restored set. This narrow sequence was identified by code review and has not been reproduced here.  
   **Fix:** Record the identity of the restore attempt and make cancellation conditional on that identity. If another copy restored the set, reject the stale cancellation and tell the user it is back.

3. **MAJOR — STILL OPEN, uncertain: Finish in another copy can omit a tapped set.**  
   [useLogRow.ts:57](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:57), [rowLog.ts:200](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:200), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Journal registration starts after a paint. If the IndexedDB draft mirror fails and another copy finishes before registration, Finish may see neither record; the delayed Log then finds an ended workout.  
   **Fix:** Coordinate Log admission and Finish across contexts, including where Web Locks is unavailable. Under that coordination, verify the workout is active and durably register the payload before accepting Log. Retain and identify the unsaved values if registration fails. Add a failure-injection test for this interval.

4. **MAJOR — STILL OPEN, uncertain: Conflicting Logs can erase a recovery record.**  
   [rowLog.ts:203](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:203), [workoutSets.ts:127](/Users/rabah/projects/anygym/src/db/workoutSets.ts:127)  
   Two copies can submit different values under the same draft ID. Their journal entries share that ID, and a successful Log deletes the entry by ID. If the other draft also failed to persist and iOS kills its copy before conflict recovery, its values may be lost. This ordering has not been reproduced.  
   **Fix:** Give each submission a distinct operation ID and journal entry, retaining the row ID separately. Delete only the matching operation after its payload commits or the user explicitly discards it.

5. **MAJOR — STILL OPEN, uncertain: An older draft snapshot can overwrite newer typing before an iOS kill.**  
   [drafts.ts:89](/Users/rabah/projects/anygym/src/lib/drafts.ts:89), [drafts.ts:108](/Users/rabah/projects/anygym/src/lib/drafts.ts:108)  
   While one copy’s IndexedDB transaction is running, another can put newer input into shared localStorage and queue its own database write. The first copy can publish its older snapshot over that input. If iOS kills the second copy before its transaction commits, the newer values may be in neither store.  
   **Fix:** Coordinate draft publication across contexts and compare the current local value with the value observed before replacing it. Merge or preserve intervening changes; test termination between publication and the newer commit.

6. **MAJOR — STILL OPEN, uncertain: Update takeover can leave a workout using unavailable files.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:137](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:137)  
   If a workout starts between the idle check and service-worker takeover, the new worker can remove old cached assets while the old page defers reload for the active workout. A later lazy-loaded screen, including Finish, can then fail offline. The race has not been reproduced here.  
   **Fix:** Coordinate workout admission with update activation, and retain the old version’s assets until existing clients have transitioned. Test an offline takeover during workout start.

7. **MAJOR — STILL OPEN: Machine settings can save the wrong load.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings belong to an exercise rather than a physical station, and an unanswered cable exercise can inherit a shared cable answer. Two stations used for the same exercise can have different starting resistance, loaded sides, or stack increments, making the displayed and saved load wrong for the station in use.  
   **Fix:** Give physical stations stable gym-specific IDs; let the user select the station and associate its settings and logged loads with that ID. Confirm legacy shared cable answers before applying them to a station.

8. **MINOR — STILL OPEN, uncertain: Finish and Undo can hide a warning for memory-only values.**  
   [draftAutoRetry.ts:106](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:106), [draftAutoRetry.ts:148](/Users/rabah/projects/anygym/src/lib/draftAutoRetry.ts:148)  
   If both stores refuse a draft, a retry that sees the workout ended clears the unsaved warning. If another copy then undoes Finish, the first copy can still hold values only in memory without that warning; an iOS kill can lose them. This has not been reproduced.  
   **Fix:** Keep the dirty state and warning until the values are durable or explicitly discarded. Revalidate and retry dirty rows if the workout reopens.

The earlier “Discard workout?” timer finding is **not repeated**: the current [useFinishAsk.ts:61](/Users/rabah/projects/anygym/src/screens/workout/useFinishAsk.ts:61) holds recent deletions while that question is open. The prior Finish receipt-value check is also present.

This was a read-only source review against the earlier reports and current checkout. I did not run fault-injection tests or kill the app on an iPhone, so this does not establish safety for every interruption ordering. The required status script could not write its log under the read-only sandbox. No files were edited.