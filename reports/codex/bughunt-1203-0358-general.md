I found **10 issues in completed features**. All were reported previously and are **STILL OPEN** in the current source. This is a read-only source review; I did not run the failure-injection tests or test on a physical iPhone.

1. **MAJOR — STILL OPEN: A submitted set can be omitted when finishing.**  
   [workoutFinish.ts:86](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:86) checks the journal and held corrections, but does not reconcile submitted rows held only in the durable draft mirror. If a journal write fails in another app context, Finish can save the workout without a set the user submitted.  
   **Fix:** Register submissions under the session lock. During Finish, reconcile durable submitted drafts against commit and cancellation receipts, refuse unresolved submissions, and include reconciled state in the Finish Undo snapshot.

2. **MAJOR — STILL OPEN: Starting a run can put an unfinished run at risk.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a recovery read error as “no run,” and [runEngine.ts:284](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:284) also permits Start while restoration is pending. A new run can replace the shared recovery snapshot, leaving the earlier run unrecoverable as it was.  
   **Fix:** Keep Start disabled until recovery succeeds, show a retryable error on failure, store snapshots by run ID, and enforce one active run transactionally.

3. **MAJOR — STILL OPEN: VoiceOver cannot activate End or Unlock.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) has pointer and keyboard hold handlers but no click activation path. A VoiceOver double-tap cannot complete the hold; on the locked screen, Unlock is the only control.  
   **Fix:** Provide an accessible activation path that opens an End or Unlock confirmation with Cancel, while retaining the hold gesture. Verify both paths with VoiceOver on an iPhone.

4. **MAJOR — STILL OPEN: “Skip the rest” discards an answer already selected.**  
   [funnel.ts:317](/Users/rabah/projects/anygym/src/lib/intake/funnel.ts:317) clears fields for the whole personal-question group, including answers already made. For example, selecting Knees under “Go easy on” and then tapping Skip the rest can remove that restriction from the resulting plan.  
   **Fix:** Preserve answers already selected, including on the current screen; mark only unanswered subsequent fields as skipped. Test the resulting saved profile and plan.

5. **MAJOR — STILL OPEN: Up next can ignore saved physical restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32) checks whether profile and history reads are ready but not whether they failed. A failed profile read is treated as an empty profile, so suggestions can ignore a saved “Go easy on” preference.  
   **Fix:** Distinguish failed reads from empty data, suppress recommendations until required reads succeed, and offer Retry.

6. **MAJOR — STILL OPEN: Cable stations share one set of weight settings.**  
   [exerciseLoad.ts:58](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:58) maps every cable exercise to `cable_station`. At a gym with cable stations that have different stack increments, configuring one changes the picker for the other, potentially offering a pin weight unavailable on the machine being used.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select the station, and associate its settings and saved loads with that ID.

7. **MAJOR — STILL OPEN: Exercise demos outside the current plan can be missing offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172) excludes demo photos from the precache, and [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17) warms only the current plan and permanent substitutions. After going offline, an unseen Quick exercise can lack its demo, contrary to SPEC §0’s offline requirement.  
   **Fix:** Make every eligible demo frame available offline after first load, and test an unseen Quick exercise outside the current plan after disconnecting.

8. **MAJOR — STILL OPEN: A failed gym read can leave the wrong gym displayed.**  
   [useActiveGym.ts:25](/Users/rabah/projects/anygym/src/db/useActiveGym.ts:25) ignores live-query errors, and the foreground retry at line 37 does not run while `unsubscribe` remains set. The old gym can stay visible after its data is no longer reliably readable, affecting equipment and load choices.  
   **Fix:** Clear or mark the displayed gym unavailable on subscription error, dispose the failed subscription, and retry on foreground or explicit user action before using gym-dependent settings.

9. **MAJOR — STILL OPEN: A failed shortened-workout save silently opens the full workout.**  
   [startBudget.ts:59](/Users/rabah/projects/anygym/src/screens/today/startBudget.ts:59) clears the chosen time before saving the trim; [TodayScreen.tsx:194](/Users/rabah/projects/anygym/src/screens/TodayScreen.tsx:194) suppresses a save failure. The user can start a full workout after choosing a shorter one, with no explanation or retry.  
   **Fix:** Consume the choice only after the trim saves successfully. On failure, retain the choice and show a retryable error before opening the workout.

10. **MINOR — STILL OPEN: Clearing a dumbbell limit leaves the old rack saved.**  
    [GymEquipment.tsx:55](/Users/rabah/projects/anygym/src/screens/settings/GymEquipment.tsx:55) ignores a cleared range because it writes only when the new value is truthy. The app can continue suggesting dumbbells based on an old maximum.  
    **Fix:** Persist the cleared range as `null`, and ensure equipment-dependent suggestions treat the range as unknown until the user enters it again.

The earlier report’s full-storage Finish finding is no longer applicable: [workoutFinish.ts:77](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:77) now retries after freeing cached pictures. The previously reported stack-add-on plateau comparison is also fixed in the current source.