I found **11 issues in completed features**. All were reported in earlier Codex reviews and remain **STILL OPEN** in the current source. The storage, timing and offline scenarios are source-traced; I did not reproduce them on an iPhone or inject failures.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted from another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log tap marks the row before registering it in IndexedDB. If another context finishes the workout in that interval, Finish can complete without the set; the delayed Log then finds an ended workout.  
   **Exact fix:** Admit submissions under the same cross-context session lock as Finish. Under that lock, verify the workout is active and durably register the submission. If Finish wins, retain the values and tell the user the Log was not accepted.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS closes the app after the submission is journaled but before the set commits, recovery retains its values but displays an ordinary unchecked row. A user who already tapped Log can miss that the set is absent from history. Finish separately detects the unresolved submission.  
   **Exact fix:** Carry recovered submission status into the displayed row, show “Not saved yet · Try again,” and retry the preserved submitted payload. Clear the warning only after commit or explicit cancellation.

3. **MAJOR — STILL OPEN: Ending a run leaves its controls usable during the save.**  
   [runEngine.ts:318](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:318), [runEngine.ts:337](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:337), [LiveRun.tsx:252](/Users/rabah/projects/anygym/src/screens/run/LiveRun.tsx:252)  
   End captures a snapshot and stops GPS before awaiting the write, while the live screen still offers Pause and Resume. During a slow save, the runner can resume what appears to be the run, then see the earlier snapshot replace it when saving completes.  
   **Exact fix:** Set an `ending` state synchronously and disable Pause, Resume and End until the write finishes. On failure, restore the paused run and its controls.

4. **MAJOR — STILL OPEN: A failed initial run save has no immediate warning.**  
   [runEngine.ts:308](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:308)  
   If the first save and its retry fail, the engine marks the run dirty but does not set the autosave warning. Until a later save fails, the runner can believe the run is stored when it exists only in memory.  
   **Exact fix:** Set `autosaveFailed` in the initial save’s failure handler and retain the existing retry behavior.

5. **MAJOR — STILL OPEN: An update takeover can block a workout screen.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   If a workout starts between applying an update and the takeover activity check, the new service worker can remove old cached files while the page defers reloading. A later lazy-loaded screen, including Finish, can fail to load. Committed sets remain in IndexedDB.  
   **Exact fix:** Coordinate workout and run starts with update application so they cannot cross that boundary. If takeover has already occurred, offer a safe reload that restores durable activity state.

6. **MAJOR — STILL OPEN: Machine settings can be applied to a different physical station.**  
   [exerciseLoad.ts:57](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:57), [gyms.ts:59](/Users/rabah/projects/anygym/src/db/gyms.ts:59)  
   Settings are keyed by exercise rather than physical machine, and an unanswered cable exercise can inherit a shared cable answer. Stations with different stack steps, starting resistance or side counts can consequently produce an incorrect picker or saved total.  
   **Exact fix:** Give physical machines stable, gym-specific IDs; let the user select the station; and associate its settings and saved loads with that ID. Treat inherited answers as unconfirmed until verified.

7. **MAJOR — STILL OPEN: Stack pins are offered before the increment is confirmed.**  
   [StackSelector.tsx:37](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:37), [StackSelector.tsx:52](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:52)  
   The selector uses the gym default with the question closed. On a 10 lb stack, it can offer and save a 35 lb pin that does not exist. SPEC §5.3 calls for asking about the increment on first use.  
   **Exact fix:** Ask the user to confirm or enter the machine’s increment before offering loggable pins, with the default presented as a suggestion.

8. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check leaves the old rack in use.**  
   [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   An incomplete or invalid range is ignored, so the old range remains saved and “Looks right” can remain enabled. The picker can later offer weights from the old rack.  
   **Exact fix:** Route incomplete or invalid input through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

9. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:164](/Users/rabah/projects/anygym/vite.config.ts:164), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the app precache, and background warming covers the current plan and permanent substitutions. An unseen Quick exercise outside that plan can have no demo in a basement, contrary to SPEC §0’s offline requirement.  
   **Exact fix:** Make eligible demo frames available offline after first load, with a clear readiness state while they download. Test an unseen Quick exercise outside the current plan after disconnecting.

10. **MAJOR — STILL OPEN: Plan targets omit “each side.”**  
    [plans.ts:277](/Users/rabah/projects/anygym/src/lib/plans.ts:277), [PlanDayList.tsx:37](/Users/rabah/projects/anygym/src/screens/plans/PlanDayList.tsx:37)  
    The plan viewer drops the item’s `eachSide` flag. A unilateral exercise prescribed for 8–12 reps per side appears as 8–12 reps, which a user can interpret as the total.  
    **Exact fix:** Include `it.eachSide` in the target wording for applicable reps and holds, and test a unilateral exercise in a shipped plan.

11. **MINOR — STILL OPEN: VoiceOver cannot read the Quick builder’s muscle coverage.**  
    [TimeMeter.tsx:28](/Users/rabah/projects/anygym/src/screens/quick/builder/TimeMeter.tsx:28), [MuscleMap.tsx:330](/Users/rabah/projects/anygym/src/components/muscles/MuscleMap.tsx:330)  
    In **Quick → Pick exercises myself**, the coverage map is hidden from assistive technology and the builder supplies no equivalent muscle list. A VoiceOver user cannot review the muscles covered by the selected workout.  
    **Exact fix:** Provide text derived from the same confirmed coverage data, update it after Add and Undo, and say when no coverage is known.

This was a read-only review; no files were changed. I did not run tests, perform visual or VoiceOver testing, or verify behavior on a physical iPhone. The normal status and test workflows write output, so I left them unrun to honor the no-edit instruction.