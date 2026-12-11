I found **11 issues in completed features**. All were reported previously and are **STILL OPEN** in the current source. The concurrency and read-failure cases are source-level findings; I did not reproduce them on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a checked set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   The row is marked submitted before its durable registration. If another app context finishes the workout in that interval, Finish can save without the set; the delayed submission then finds an ended workout.  
   **Fix:** Register each submission durably under the same session lock as Finish while checking that the workout is active. Have Finish reject unresolved registrations and preserve them for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept different values as proof a set saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish treats a submitted draft as resolved if a set or receipt has the same ID, without comparing its values. If two contexts submit 53 lb and 73 lb under that ID, the 53 lb receipt can stand in for the unsaved 73 lb submission.  
   **Fix:** Compare the submitted payload’s fingerprint with the committed set or receipt using the existing conflict and lineage rules. Keep mismatched or unknown payloads unresolved and retryable.

3. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation checks that profile and training reads have finished, but not that they succeeded. A failed profile read can be treated as an empty profile, so suggestions may omit the lifter’s “Go easy on” restrictions.  
   **Fix:** Suppress suggestions when either required read fails, show a retryable error, and generate ideas only after both reads succeed.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old range saved.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   Clearing or invalidating a range sends `undefined`, which this handler ignores. The old range remains saved, and “Looks right” can remain enabled, so the picker can offer weights the lifter has removed from the gym’s equipment information. Settings has a separate clear path; the gym-check flow does not use it.  
   **Fix:** Route an empty or invalid range through `clearRange` in GymCheck, clear the remembered range, and keep confirmation disabled until the range is valid.

5. **MAJOR — STILL OPEN: Cable settings do not identify the physical station.**  
   [exerciseLoad.ts:62](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:62)  
   Settings are keyed by exercise. If the same exercise is performed on two cable stations with different increments, the second station inherits the first station’s setting and can offer a pin value it does not have.  
   **Fix:** Give each physical station a stable gym-specific ID, let the lifter select it, and associate its settings and saved loads with that ID.

6. **MAJOR — STILL OPEN: Search discards the Quick builder’s selections.**  
   [QuickScreen.tsx:205](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:205)  
   After adding exercises in the swipe builder, tapping “Search the list” starts or opens a workout without carrying over the kept exercises or selected duration. The lifter’s assembled workout disappears from the flow.  
   **Fix:** Pass the kept exercises and duration into the search flow and preserve them when searched exercises are added.

7. **MAJOR — STILL OPEN: A recovered failed set looks like an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54)  
   If the app closes after a submission is journaled but before it commits, recovery retains the values without clearly identifying the earlier submission as unsaved. The lifter may believe their checked set was recorded. Finish separately checks for unresolved submissions.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again,” clearing that status only after the preserved submission commits.

8. **MAJOR — STILL OPEN: A fastest-distance record can cross an untimed auto-pause leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29)  
   On leaving auto-pause, the tracker can add distance whose time is unknown without recording a break. The record calculation can then treat that leg as part of a continuous timed effort and show an unsupported result.  
   **Fix:** Persist an explicit boundary for untimed legs and exclude efforts crossing it, including after saving and reloading the run.

9. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:163](/Users/rabah/projects/anygym/vite.config.ts:163), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from precaching, and background warming covers the current plan and its permanent substitutions. An unseen Quick exercise outside that plan can have no demo in a gym without signal, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make eligible demo frames available offline after first load, indicate while their download is incomplete, and verify an unseen exercise after disconnecting.

10. **MINOR — STILL OPEN: Undo can restore two sets with the same order.**  
    [workoutSets.ts:58](/Users/rabah/projects/anygym/src/db/workoutSets.ts:58)  
    Retrying an earlier failed set can reuse the order of a deleted set awaiting Undo. Undo then restores the deleted set at that same order. Both survive, but display and “last time” ordering can be ambiguous.  
    **Fix:** Include outstanding tombstone orders when selecting the retry’s insertion point, within the same transaction, and choose an unoccupied order that preserves tap order.

11. **MINOR — STILL OPEN: The Quick builder can exceed the chosen time.**  
    [quickBuilder.ts:126](/Users/rabah/projects/anygym/src/lib/quickBuilder.ts:126)  
    The fit check allows the shared two-minute slack *over* the budget. A 15-minute builder can therefore offer a card that brings the estimate to 17 minutes, although SPEC §20.3 says a card that would run past the selected minutes must no longer appear.  
    **Fix:** Compare the resulting estimate directly with the selected budget for builder cards; retain the two-minute threshold only for deciding when Start becomes the main action.

I excluded earlier findings whose relevant code has changed, including the onboarding “Skip the rest” issue and the missing accessible activation path on run hold controls. This was a read-only source review; I did not run the test suites or verify layouts, VoiceOver, storage failures, or timing races on a physical phone.