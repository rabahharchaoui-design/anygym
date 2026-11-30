The source review found **11 issues in completed functionality**. All were reported in earlier Codex reviews and are **STILL OPEN** in the current source. The save-safety issues generally require a storage failure, overlapping app contexts, or both; those conditions matter when assessing their likelihood.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [workoutFinish.ts:78](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:78) checks the journal and held corrections, but does not reconcile submitted rows held only in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without a set the user submitted.  
   **Exact fix:** Register submissions under the session lock. At Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include the reconciled state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: A run recovery read error can put the previous run at risk.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a storage error as though no run exists and enables starting another. The new run’s snapshot can overwrite the earlier run’s recovery snapshot.  
   **Exact fix:** Distinguish a read failure from an empty result, offer Retry, and block Start until recovery succeeds. Store snapshots by run ID and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: Restoring a backup silently drops an unfinished run.**  
   [backup.ts:37](/Users/rabah/projects/anygym/src/db/backup.ts:37) filters unfinished runs out during restore. A backup taken mid-run can therefore restore without the recorded route and without warning. PLAN 4.4b requires that the run not restore *as active*; it does not require silently discarding it.  
   **Exact fix:** Until unfinished-run backup is supported, prevent backup during a run and explain why; alternatively, preserve the run and restore it safely in a paused state.

4. **MAJOR — STILL OPEN: Recovery can discard unsaved weight or reps.**  
   [setTable.ts:175](/Users/rabah/projects/anygym/src/lib/setTable.ts:175) checks differing payloads only when draft and receipt revisions match. Separate contexts allocate revisions independently, so a lower-revision draft containing values that never saved can be consumed by another context’s receipt.  
   **Exact fix:** Consume a draft only when its payload matches committed evidence or causal history proves it was superseded. Preserve conflicts at every revision and coordinate revision allocation across contexts.

5. **MAJOR — STILL OPEN: A backup can omit a retained correction.**  
   [backup.ts:87](/Users/rabah/projects/anygym/src/db/backup.ts:87) captures held corrections before the database snapshot. A failed edit retained between those reads can be absent from both the exported set and the retryable corrections, so a restore returns the older values.  
   **Exact fix:** Read durable held corrections in the same snapshot transaction as sets, journals, and supersession receipts; coordinate fallback capture with mutation registration under the session lock.

6. **MAJOR — STILL OPEN: Two rapid checks can acknowledge only one set write.**  
   [logQueue.ts:77](/Users/rabah/projects/anygym/src/lib/logQueue.ts:77) returns the running exercise write’s promise even when the second submission has a different ID. Two overlapping claims can consequently report success for one write. An earlier audit reproduced the queue interleaving; **I’m not sure ordinary phone taps can reach the required timing**.  
   **Exact fix:** Reserve the exercise synchronously, deduplicate only identical submission IDs, queue distinct submissions, and acknowledge each only after its own write commits.

7. **MAJOR — STILL OPEN: A removed draft can return with its old values.**  
   [drafts.ts:194](/Users/rabah/projects/anygym/src/lib/drafts.ts:194) can reinsert a clean cached draft when its durable slot is absent. If localStorage is unavailable and another context removes that draft, its old weight and reps can return as a pending row and be logged again.  
   **Exact fix:** Merge only dirty updates and explicit deletions. Clean cached rows must adopt the committed state, including an absent slot.

8. **MAJOR — STILL OPEN: VoiceOver activation cannot end or unlock a run.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) and [useHold.ts:54](/Users/rabah/projects/anygym/src/hooks/useHold.ts:54) handle sustained pointer or keyboard presses but provide no click activation path. A normal VoiceOver double-tap cannot complete Hold to end or Hold to unlock; the latter is the locked screen’s only control.  
   **Exact fix:** Add an accessible activation path that opens an End or Unlock confirmation with Cancel, while retaining the hold gesture. Verify both paths with VoiceOver on an iPhone.

9. **MAJOR — STILL OPEN: Exercise demos outside the current plan can be unavailable offline.**  
   [vite.config.ts:177](/Users/rabah/projects/anygym/vite.config.ts:177) excludes exercise photos from the precache, while [useWarmPlanPhotos.ts:22](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:22) warms only the current plan and permanent substitutions. After setup online, a user who goes offline and chooses an unseen Quick exercise outside that plan can find its demo missing, contrary to SPEC §0.  
   **Exact fix:** Make every eligible exercise demo frame available offline after first load, and test an unseen Quick exercise outside the plan after going offline.

10. **MAJOR — STILL OPEN: Different cable stations share one setting.**  
    [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every exercise named “cable” to `cable_station`. If two stations at one gym have different stack increments, configuring one changes the picker for the other, which can offer and save a pin weight unavailable on the station in use.  
    **Exact fix:** Give each physical machine a stable gym-specific ID, let the user select it for the exercise, and associate its settings and saved loads with that ID.

11. **MAJOR — STILL OPEN: Stack add-ons can trigger a false plateau.**  
    [recovery.ts:137](/Users/rabah/projects/anygym/src/lib/coach/recovery.ts:137) compares pin values without their add-ons. Hard workouts at 100 + 25 lb and 100 + 50 lb can be described as the same weight and prompt a lighter target, although recorded resistance increased from 125 to 150 lb.  
    **Exact fix:** Compare complete saved loads with `sameResistance()` and format the explanation from the complete resistance.

This was a read-only source review; I made no edits. I did not rerun the earlier failure-injection reproductions or test on a physical iPhone. I found no sufficiently substantiated small-iPhone clipping issue to add.