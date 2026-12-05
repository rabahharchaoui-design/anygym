I found **five still-open issues** in built features. Three can cause the app to offer a weight that does not match the equipment; two can lose a weight correction under cross-context or storage-failure conditions.

1. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise with “cable” in its name to `cable_station`. If a gym has stations with different stack increments, setting one changes the picker for all of them. The user can select and save a pin weight that is unavailable on the station being used.  
   **Exact fix:** Give each physical station a stable gym-specific ID; let the user select the station and associate its settings and saved loads with that ID.

2. **MAJOR — STILL OPEN: A dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit; [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) accepts them without checking the originating unit. If the gym changes from lb to kg in another app context while this screen remains open, a cached **5–50 lb** range can be restored as **5–50 kg**. The picker can then offer dumbbells the gym does not have.  
   **Exact fix:** Cache and submit the range with its unit, reject a unit mismatch inside the database transaction, and clear or revalidate the cache when the gym unit changes.

3. **MAJOR — STILL OPEN: Clearing the dumbbell range leaves the old rack available.**  
   [GymEquipment.tsx:55](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:55) ignores an undefined range, including the value emitted when a field is cleared. The old range remains saved, so the workout picker can continue offering weights after the user has removed the range.  
   **Exact fix:** Pass an explicit `null` to `setGymEquipment` when the range is cleared, and keep the picker unavailable until a valid range is saved.

4. **MAJOR — STILL OPEN: Recovery can discard an unsaved weight correction.**  
   [setTable.ts:176](/Users/rabah/projects/anygym/src/lib/setTable.ts:176) treats a different payload as a conflict only when the draft and receipt revisions match. Separate app contexts allocate revisions independently, so a higher-revision receipt can consume a different, lower-revision draft whose weight or reps never saved.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) reads held corrections before taking the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring the backup returns the older weight.  
   **Exact fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback capture and mutation registration under the session lock.

This was a **read-only source review**; I did not edit files, run tests, or reproduce the cross-context and storage-failure cases on an iPhone. The earlier reports’ rapid-check queue and missing submitted-draft Finish checks have been addressed in the current source, so I excluded them. The load constructors I traced retain bar weight, plate sides, machine starting resistance, units and stack add-ons; that review does not establish that every possible equipment path is correct.