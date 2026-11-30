I found six issues in completed functionality. All have appeared in earlier reports and remain **STILL OPEN** in the current source. The first four can cause a saved workout or restored backup to omit or change a weight; the last two can make equipment choices or coaching misleading.

1. **MAJOR — STILL OPEN: Finishing can omit a submitted set after a journal failure.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but does not reconcile submitted drafts held only in the durable draft mirror. If a Log journal write fails in another app context, finishing can save the workout without the set the user submitted.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts and refuse to finish while any submission is unresolved.

2. **MAJOR — STILL OPEN: Recovery can discard an unsaved weight or rep correction.**  
   [setTable.ts:163](/Users/rabah/projects/anygym/src/lib/setTable.ts:163) compares different payloads only when draft and receipt revisions match. Two app contexts allocate revisions independently, so a lower-revision draft with a different, unsaved weight can be consumed by a higher-revision receipt.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicting payloads at every revision and coordinate revision allocation across contexts.

3. **MAJOR — STILL OPEN: A removed draft can reappear with its old weight.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194) reinserts a clean cached draft when the durable slot is absent. When localStorage is unavailable and another context has removed that draft, the old weight and reps can return as a pending row and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including an absent slot.

4. **MAJOR — STILL OPEN: A backup can omit a retained weight correction.**  
   [backup.ts:82](/Users/rabah/projects/anygym/src/db/backup.ts:82) captures held corrections before reading the database snapshot. A failed edit retained between those reads can be absent from both the exported set and the retryable corrections; restoring the backup returns the old weight.  
   **Exact fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and supersession receipts, and coordinate fallback capture with mutation registration under the session lock.

5. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise named “cable” to `cable_station`. If two stations at the same gym have different stack increments, configuring one changes the picker for the other. The picker can then offer and save a pin weight unavailable on the station the user is using.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, allow the user to select it for the exercise, and associate its settings and saved loads with that ID.

6. **MAJOR — STILL OPEN: A cached dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not verify the entry unit. If the gym’s unit changes while the equipment screen is open, a cached 5–50 lb range can be restored as 5–50 kg, offering weights the gym may not have.  
   **Exact fix:** Store the unit with the cached range, pass the entry unit to the setter, and reject a unit mismatch inside its transaction. Clear or revalidate the cache when the gym unit changes.

This was a read-only source review; I did not edit files or run the app. The failure and cross-context timing scenarios were not reproduced on a physical iPhone during this review. The earlier reported retry mismatch caused by rebuilding a submitted load has since been addressed in the current row builder, so I have not repeated it.