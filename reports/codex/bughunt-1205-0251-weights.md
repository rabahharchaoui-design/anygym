I found **seven issues still open** in built features. The equipment issues can offer weights that do not match the equipment; the others can lose or restore incorrect set data under overlapping actions or storage failures.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [workoutFinish.ts:80](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:80) checks the journal and held corrections but does not reconcile submitted rows in the durable draft mirror. If another app context’s journal write fails, Finish can close the workout without a set the user checked.  
   **Exact fix:** Register submissions under the session lock. During Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Undo snapshot.

2. **MAJOR — STILL OPEN: Two rapid checks can acknowledge only one set.**  
   [useLogRow.ts:34](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:34), [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77). Two rows can be claimed before their deferred writes start. If the writes overlap, the second can receive the first row’s successful promise without writing its own set. The earlier report reproduced the queue interleaving; **I’m not sure ordinary iPhone taps can reach the required timing**.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct IDs, and acknowledge each claim only after its own write commits.

3. **MAJOR — STILL OPEN: Recovery can discard an unsaved weight correction.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) checks for a different payload only when the draft and receipt revisions match. App contexts allocate revisions independently, so a higher-revision receipt can consume a different, lower-revision draft whose weight or reps never saved.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

4. **MAJOR — STILL OPEN: A removed draft can return with its old weight.**  
   [drafts.ts:210](/Users/rabah/projects/anygym/src/lib/drafts.ts:210) can reinsert a clean cached draft when its durable slot is absent. With localStorage unavailable, a row removed in another context can reappear with old weight and reps and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the durable state, including an absent slot; refresh the memory copy from the committed merge.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) reads held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns the older weight.  
   **Exact fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

6. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:57](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:57) maps every exercise named “cable” to `cable_station`. If two stations have different stack increments, configuring one changes the picker for the other. The app can offer and save a pin weight unavailable on the station being used.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

7. **MAJOR — STILL OPEN: A dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not verify the unit on write. If the gym unit changes in another context while the equipment screen remains open, a cached **5–50 lb** range can be restored as **5–50 kg**, offering weights the gym may not have.  
   **Exact fix:** Store the unit with the cached range, pass it to the setter, reject a mismatch inside the transaction, and clear or revalidate the cache when the gym unit changes.

This was a read-only source review; I did not edit files or rerun the earlier failure-injection tests. I traced the load constructors and current settings paths but did not reproduce the timing and cross-context scenarios on a physical iPhone. The previously reported Retry display mismatch and stack-add-on plateau issue are fixed in the current source, so they are excluded.