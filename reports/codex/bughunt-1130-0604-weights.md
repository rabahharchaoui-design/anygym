I found **seven issues in completed features**. All were reported in earlier Codex reviews and remain **STILL OPEN** in the current source. The highest-risk cases can omit or replace a recorded lift; the equipment issues can offer weights that do not match the gym.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but does not reconcile submitted rows held only in the durable draft mirror. If a Log journal write fails in another app context, Finish can save the workout without a set the user submitted.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts and refuse to finish while a submission remains unresolved.

2. **MAJOR — STILL OPEN: Recovery can discard an unsaved weight or reps.**  
   [setTable.ts:163](/Users/rabah/projects/anygym/src/lib/setTable.ts:163) checks for a different payload only when the draft and receipt revisions are equal. Separate app contexts allocate revisions independently, so a lower-revision draft containing a different, unsaved weight can be consumed by a higher-revision receipt.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

3. **MAJOR — STILL OPEN: A removed draft can reappear with its old weight.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194) reinserts a clean cached draft when its durable slot is absent. If localStorage is unavailable and another context removes the draft, the old weight and reps can return as a pending row and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including an absent slot.

4. **MAJOR — STILL OPEN: A backup can omit a retained weight correction.**  
   [backup.ts:82](/Users/rabah/projects/anygym/src/db/backup.ts:82) captures held corrections before reading the database snapshot. A failed edit retained between those reads can be absent from both the exported set and the retryable corrections. Restoring the backup then returns the old weight.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback capture with mutation registration under the session lock.

5. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise named “cable” to `cable_station`. If two stations in the same gym have different stack increments, configuring one changes the picker for the other. The app can offer and save a pin weight unavailable on the station being used.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

6. **MAJOR — STILL OPEN: A cached dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not verify the entry unit. If the gym unit changes while the equipment screen remains open, a cached **5–50 lb** range can be restored as **5–50 kg**, offering weights the gym may not have.  
   **Exact fix:** Store the unit with the cached range, pass the entry unit to the setter, and reject a mismatch inside its transaction. Clear or revalidate the cache when the gym unit changes.

7. **MAJOR — STILL OPEN: Stack add-ons can produce a false plateau.**  
   [recovery.ts:134](/Users/rabah/projects/anygym/src/lib/coach/recovery.ts:134) compares picked pin values without their add-ons. Hard workouts at **100 + 25 lb** and **100 + 50 lb** can be described as the same weight and prompt a lighter target, although recorded resistance rose from **125 to 150 lb**.  
   **Exact fix:** Compare complete saved loads with `sameResistance()` and format the explanation from the complete resistance.

This was a read-only source review; I made no edits. I traced the load constructors and the settings, logging, recovery and display paths, but did not rerun the earlier failure-injection reproductions or verify cross-context timing on a physical iPhone. The earlier reported mismatch in which a failed row was rebuilt for display but retried with its old load has been addressed in the current row builder, so it is excluded.