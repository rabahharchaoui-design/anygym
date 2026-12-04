The current source still contains seven previously reported issues that can lose a weight, offer an equipment setting the user cannot reproduce, or save an incomplete workout. I found no new confirmed arithmetic error in the load constructors I traced.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:80](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:80) checks the journal and held corrections, but does not reconcile submitted rows in the durable draft mirror. If a Log journal write fails in another app context, Finish can save the workout without that submitted set.  
   **Exact fix:** Register submissions under the session lock. During Finish, reconcile durable submitted drafts against commit and cancellation receipts, and refuse to finish while any submission is unresolved.

2. **MAJOR — STILL OPEN: Rapid checks can acknowledge a set without writing it.**  
   [useLogRow.ts:34](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:34), [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77). Two different rows can be claimed before their deferred writes start; the second `submit` can receive the first row’s promise without running its own write. An earlier report reproduced the queue interleaving. **I’m not sure ordinary iPhone taps can reach the timing.**  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct submissions, and acknowledge each only after its own write commits.

3. **MAJOR — STILL OPEN: Recovery can discard an unsaved weight correction.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) detects a different payload only when the draft and receipt revisions match. Separate app contexts allocate revisions independently, so a higher-revision receipt can consume a different draft whose weight or reps never saved.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: A removed draft can return with its old weight.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194) can reinsert a clean cached draft when its durable slot is absent. With localStorage unavailable, a row removed in another context can reappear and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the durable state, including an absent slot.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:83](/Users/rabah/projects/anygym/src/db/backup.ts:83) reads held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns the older weight.  
   **Exact fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and receipts. Coordinate fallback capture with mutation registration under the session lock.

6. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every cable exercise to `cable_station`. If two stations have different stack increments, configuring one changes the picker for the other. The app can offer and save a pin weight unavailable on the station in use.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID.

7. **MAJOR — STILL OPEN: A dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30), [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56). The equipment screen caches range numbers without their unit, and the setter does not verify it. If the gym unit changes in another context while the screen remains open, a cached **5–50 lb** range can be restored as **5–50 kg**. The picker can then offer weights the gym does not have.  
   **Exact fix:** Cache the unit with the range, pass it to the setter, and reject a mismatch inside the transaction. Clear or revalidate the cache when the gym unit changes.

This was a read-only source review; I did not edit files or rerun the earlier failure-injection tests. The cross-context and timing scenarios were not tested on a physical iPhone. Prior reports covered extensive lb/kg plate combinations; in the current source, bar and machine loads retain their base, plates, unit and side count, while dumbbell pairs and stack add-ons are included in their saved totals. I also checked that the earlier stack-add-on plateau finding has been fixed and excluded it.