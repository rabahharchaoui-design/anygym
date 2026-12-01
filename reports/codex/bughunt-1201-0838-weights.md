I found **seven still-open issues** in built functionality. Six can lose, restore or offer an incorrect weight; the seventh can give misleading weight advice. The most direct equipment problems involve multiple cable stations and a gym-unit change.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but does not reconcile submitted drafts in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without a set the user submitted.  
   **Fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, and refuse to finish while any submission remains unresolved.

2. **MAJOR — STILL OPEN: Recovery can discard an unsaved weight or rep correction.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) compares differing payloads only when their revisions match. Separate app contexts allocate revisions independently, so a receipt with a higher revision can consume a different draft whose correction never saved.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

3. **MAJOR — STILL OPEN: A removed draft can return with an old weight.**  
   [drafts.ts:210](/Users/rabah/projects/anygym/src/lib/drafts.ts:210) reinserts a clean cached draft when its durable slot is absent. With localStorage unavailable, a row removed in another context can return as pending and be logged again.  
   **Fix:** Merge only dirty updates and explicit deletions; clean cached rows must adopt the durable state, including an absent slot.

4. **MAJOR — STILL OPEN: A backup can omit a retained weight correction.**  
   [backup.ts:89](/Users/rabah/projects/anygym/src/db/backup.ts:89) reads held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and retryable corrections. Restoring the backup then returns the older weight.  
   **Fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and receipts. Coordinate fallback capture with mutation registration under the session lock.

5. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise named “cable” to `cable_station`. If two stations have different stack increments, setting up one changes the picker for the other. The app can offer and save a pin weight unavailable on the station in use.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

6. **MAJOR — STILL OPEN: A dumbbell range can be restored in the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not check the unit on write. If the gym unit changes in another context while this screen is open, a cached 5–50 lb range can be restored as 5–50 kg. The picker can then offer weights the gym does not have.  
   **Fix:** Store the unit with the cached range, pass it to the setter, and reject a mismatch inside the transaction. Clear or revalidate the cache when the gym unit changes.

7. **MAJOR — STILL OPEN: Stack add-ons can trigger a false plateau.**  
   [recovery.ts:134](/Users/rabah/projects/anygym/src/lib/coach/recovery.ts:134) compares picked pin values without their add-ons. Hard workouts at 100 + 25 lb and 100 + 50 lb can be described as the same weight and prompt a lighter target, even though resistance increased from 125 to 150 lb.  
   **Fix:** Compare complete saved resistance with `sameResistance()` and format the explanation from the complete load.

The previously reported Retry mismatch has been fixed: submitted rows now display the submitted load snapshot, including its bar identity. I did not repeat it as a finding.

This was a read-only source review; I did not edit files or run tests. The cross-context and write-failure scenarios above are supported by the code paths and earlier reports, but I did not reproduce their timing on a physical iPhone in this review.