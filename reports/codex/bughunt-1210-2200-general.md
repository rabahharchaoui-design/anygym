I found nine issues in completed features. All have appeared in earlier reports and are **STILL OPEN** in the source reviewed. The review was read-only; I did not run tests or reproduce the timing and VoiceOver cases on a physical iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:118](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:118)  
   Log marks a draft before its submission is durably registered. If another context finishes in that interval, Finish can see no unresolved submission and save without the set; the later Log encounters an ended workout. This is a source-level race that I did not reproduce.  
   **Fix:** Register the submission under the session lock while checking that the workout is active. Under the same lock, have Finish reconcile submissions with commit and cancellation receipts and refuse unresolved ones; include that state in Finish Undo.

2. **MAJOR — STILL OPEN: Starting a run while recovery is pending can endanger the previous run.**  
   [runEngine.ts:245](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:245), [runEngine.ts:299](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:299)  
   Start rejects a known active run or a failed read, but does not require the initial recovery read to have completed. If recovery takes longer than the countdown, a new run can start while an unfinished run is still being read and can replace its recovery state. This timing case was not reproduced.  
   **Fix:** Disable countdown and Start until recovery succeeds, enforce the same readiness check inside the engine, and store recovery snapshots by run ID.

3. **MAJOR — STILL OPEN: “Skip the rest” deletes answers already given.**  
   [funnel.ts:317](/Users/rabah/projects/anygym/src/lib/intake/funnel.ts:317)  
   The action clears every visible field in the personal-question group. For example, a lifter who selected “Go easy on” Knees can lose that restriction when tapping Skip the rest, and the generated plan can ignore it.  
   **Fix:** Preserve all existing answers, including selections on the current screen, and mark only unanswered subsequent fields as skipped. Test both the saved profile and the generated plan.

4. **MAJOR — STILL OPEN: Up next can ignore restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation waits for the profile and training reads to be ready but does not check their error states. A failed profile read can therefore be treated as an empty profile, producing ideas without the saved “Go easy on” restrictions.  
   **Fix:** Suppress recommendations when either required read fails, show a retryable error, and generate ideas only after successful reads.

5. **MAJOR — STILL OPEN: Clearing the dumbbell range leaves the old rack in use.**  
   [useEquipmentEdit.ts:32](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:32)  
   The range editor can emit `undefined` when its input is cleared or invalid, but this handler ignores it. The saved range remains available, so the picker can offer a weight the lifter has removed from the gym’s equipment information.  
   **Fix:** Save `null` when the range is cleared or invalid, clear the remembered range as appropriate, and prevent range-based choices until a valid range is saved.

6. **MAJOR — STILL OPEN: A recovered failed Log looks like an ordinary unchecked row.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239)  
   If the app is killed after a submission is journaled but before it commits, recovery retains the values but does not tell the lifter that the earlier submission needs retrying. They can continue believing it was recorded. Finish does check for unresolved submissions.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again,” clearing it only after the preserved submission commits.

7. **MAJOR — STILL OPEN: VoiceOver may leave a runner unable to unlock or end a run.**  
   [HoldButton.tsx:24](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:24)  
   The button depends on hold handlers and has no accessible click activation path. A VoiceOver double-tap is unlikely to complete the hold, and Unlock is the sole control on the locked screen. I could not verify this on an iPhone.  
   **Fix:** Add an accessible activation path that opens an End or Unlock confirmation with Cancel, retain the touch hold, and verify both actions with VoiceOver on an iPhone.

8. **MAJOR — STILL OPEN: A fastest-distance record can include an untimed auto-pause leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29)  
   On leaving an auto-paused position, the tracker can add distance with unknown time without recording a break. The record calculation then treats the points as a continuous timed stretch, potentially reporting an unsupported fastest effort.  
   **Fix:** Persist an explicit boundary for untimed legs and exclude any effort crossing it. Test both the saved run and the record calculation.

9. **MAJOR — STILL OPEN: Unseen exercise demos can be unavailable offline.**  
   [vite.config.ts:163](/Users/rabah/projects/anygym/vite.config.ts:163), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from precaching, and background warming covers the current plan and its permanent substitutions. After first load, an unseen Quick exercise outside that plan can have no demo in a gym without signal, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make every eligible demo frame available offline after first load, with a visible indication until the download completes. Test an unseen Quick exercise outside the current plan after disconnecting.

The earlier report that all cable exercises share one machine ID no longer matches the current source: it now uses an exercise-specific cable station ID, so I have not repeated that finding.