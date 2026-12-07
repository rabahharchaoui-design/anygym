The review found five **still-open MAJOR issues** in completed features. Three can offer weights that do not match the equipment; two can lose a weight correction in failure or concurrent-use scenarios.

1. **MAJOR — STILL OPEN: Different cable stations share settings.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) assigns every exercise named “cable” the same `cable_station` identity. If a gym has stations with different stack increments, configuring one changes the picker for the others. The user can select and save a pin weight unavailable on the station they used.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID.

2. **MAJOR — STILL OPEN: A cached dumbbell range can acquire the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches the range without its unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) accepts it without checking the unit. If the gym changes from lb to kg in another app context while this screen remains open, a cached 5–50 lb range can be restored as 5–50 kg. The picker can then offer weights the gym does not have.  
   **Fix:** Cache and submit the range with its unit, reject a mismatch inside the database transaction, and clear or revalidate the cache when the unit changes.

3. **MAJOR — STILL OPEN: Clearing the dumbbell range leaves the old range saved.**  
   [GymEquipment.tsx:55](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:55) ignores the undefined value emitted when a range field is cleared. The old range remains available to the workout picker, even though the user removed it.  
   **Fix:** Pass `null` to `setGymEquipment` when the range becomes invalid or is cleared, and keep the picker unavailable until a valid range is saved.

4. **MAJOR — STILL OPEN: Recovery can discard an unsaved correction.**  
   [setTable.ts:176](/Users/rabah/projects/anygym/src/lib/setTable.ts:176) treats a different payload as a conflict only when its revision matches the receipt. Separate app contexts can allocate revisions independently; a higher-revision receipt can therefore consume a different lower-revision draft whose corrected weight or reps never saved.  
   **Fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:90](/Users/rabah/projects/anygym/src/db/backup.ts:90) reads held corrections before taking the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections; restoring that backup returns the older weight.  
   **Fix:** Capture durable held corrections in the same snapshot transaction as sets, journals and supersession receipts, and coordinate fallback capture with mutation registration under the session lock.

This was a **read-only source review**; I did not edit files, run tests, or reproduce the concurrency and storage-failure cases on an iPhone. In the paths traced, load records retain the bar or machine base, plate sides, unit and stack add-ons. That observation does not establish that every equipment combination is correct.