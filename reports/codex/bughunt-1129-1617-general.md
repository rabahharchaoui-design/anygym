I found 12 issues in completed functionality. All were reported before and remain **STILL OPEN** in the source reviewed. Several data-loss cases require a storage failure, overlapping app contexts, or both; those conditions are noted below.

1. **MAJOR — STILL OPEN: Finishing can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections but does not reconcile submitted rows held only in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without a set the user submitted.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Undo snapshot.

2. **MAJOR — STILL OPEN: A recovery read failure can put an unfinished run at risk.**  
   [runEngine.ts:249](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:249) treats a storage error as if there were no run to restore. The user can start another run, whose snapshot can overwrite the earlier run’s recovery snapshot.  
   **Exact fix:** Distinguish a read error from an empty result, offer Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: A backup silently omits an unfinished run on restore.**  
   [backup.ts:37](/Users/rabah/projects/anygym/src/db/backup.ts:37) filters unfinished runs out when restoring. Someone who backs up during a run and restores on another phone loses that run’s recorded route from the restored data without a warning. Completed PLAN item 4.4b explicitly says the run must not restore *as active*.  
   **Exact fix:** Prevent backup during an active run with an explanation until unfinished-run backup is supported, or preserve the run and snapshot in the backup and restore it in a safe, paused state consistent with the product decision.

4. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) checks for a different payload only when draft and receipt revisions match. Separate contexts allocate revisions independently, so a lower-revision draft containing values that never saved can be discarded.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and its retryable corrections, so restoring returns the older values.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals and supersession receipts. Coordinate fallback and memory capture with mutation registration under the session lock.

6. **MAJOR — STILL OPEN: Rapid checks can acknowledge an unwritten set.**  
   [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns an existing exercise write’s promise even for a different submission ID. Two claims made before their deferred writes start can therefore report success for one write. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct submissions, and acknowledge each only after its own write commits.

7. **MAJOR — STILL OPEN: VoiceOver activation cannot end or unlock a run.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) and [useHold.ts:54](/Users/rabah/projects/anygym/src/hooks/useHold.ts:54) handle sustained pointer or keyboard presses, but have no click activation path. A normal VoiceOver double-tap cannot complete **Hold to end**; the same applies to **Hold to unlock**, the only control on the locked screen.  
   **Exact fix:** Add an accessible activation path that opens an End or Unlock confirmation with Cancel, while retaining the hold gesture. Verify both paths with VoiceOver on an iPhone.

8. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise with “cable” in its name to the same machine key. At a gym with stations using different stack increments, configuring one changes the picker for the other, potentially offering and saving an unavailable pin weight.  
   **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

9. **MAJOR — STILL OPEN: A dumbbell range can be reinterpreted in the wrong unit.**  
   [GymEquipment.tsx:30](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:30) caches range numbers without their unit, and [gymList.ts:56](/Users/rabah/projects/anygym/src/db/gymList.ts:56) does not verify the entry unit. After a gym unit change while the equipment screen is open, a cached 5–50 lb range can be stored as 5–50 kg, offering weights the gym may not have.  
   **Exact fix:** Store the unit with the cached range, pass the entry unit to the setter, and reject a mismatch inside its transaction. Clear or revalidate cached fields when the gym unit changes.

10. **MAJOR — STILL OPEN: Stack add-ons can trigger a false plateau.**  
    [recovery.ts:137](/Users/rabah/projects/anygym/src/lib/coach/recovery.ts:137) compares pin values without add-ons. Hard workouts at 100 + 25 lb and 100 + 50 lb can be described as the same weight and prompt a lighter target, although recorded resistance increased from 125 to 150 lb.  
    **Exact fix:** Compare complete saved loads using `sameResistance()` and format the explanation from complete resistance.

11. **MAJOR — STILL OPEN: Unseen exercise demos are unavailable offline.**  
    [vite.config.ts:177](/Users/rabah/projects/anygym/vite.config.ts:177) excludes exercise photos from the precache, while [useWarmPlanPhotos.ts:22](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:22) warms only the current plan and permanent substitutions. After setup online, a user who goes offline and chooses a Quick exercise outside that plan can find its demo missing, contrary to SPEC §0’s offline requirement.  
    **Exact fix:** Make every eligible exercise demo frame available offline after first load, and test a Quick exercise outside the plan after going offline.

12. **MAJOR — STILL OPEN: Run setup accesses location before a run is active.**  
    [RunStart.tsx:52](/Users/rabah/projects/anygym/src/screens/run/RunStart.tsx:52) enables [useGeo.ts:79](/Users/rabah/projects/anygym/src/hooks/useGeo.ts:79), which automatically starts a location watch when permission is already granted. This conflicts with SPEC §0’s requirement that location be used only while a run is active. Completed PLAN item 4.2 calls for the setup behavior, so the documents conflict.  
    **Exact fix:** To satisfy SPEC §0, start the location watch only when the run becomes active, stop it when the run ends, and update the setup GPS status accordingly.

This was a read-only source review. I did not rerun failure-injection reproductions or test on a physical iPhone; the timing-dependent and VoiceOver findings retain those verification limits. I found no sufficiently substantiated small-iPhone clipping issue to add.