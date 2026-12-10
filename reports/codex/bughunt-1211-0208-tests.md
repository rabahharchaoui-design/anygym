The review found **seven still-open product issues** in completed features, followed by **five test blind spots**. The race and VoiceOver findings are based on source inspection; I did not reproduce them on an iPhone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   Log marks the row before its durable submission is registered. If another context finishes during that interval, the workout can end without the set, and the delayed Log then encounters an ended workout.  
   **Fix:** Register the submission durably under the same session lock as Finish, while checking that the workout is active. Make Finish refuse unresolved registrations and preserve them for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can accept different values as proof that a submission saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish considers a submitted draft resolved if a set or receipt has the same ID, without checking its values. If two contexts submit 53 lb and 73 lb under that ID, the 53 lb receipt can stand in for the unsaved 73 lb submission.  
   **Fix:** Compare the submitted payload with the committed set or receipt using the existing conflict and lineage rules. Keep mismatched or unknown payloads unresolved and retryable.

3. **MAJOR — STILL OPEN: “Skip the rest” deletes answers already given.**  
   [funnel.ts:317](/Users/rabah/projects/anygym/src/lib/intake/funnel.ts:317)  
   The action marks the entire personal-question group skipped and deletes its answers. For example, a lifter can select Knees under “Go easy on,” then lose that restriction by tapping Skip the rest.  
   **Fix:** Preserve answered fields, including selections on the current screen, and mark only unanswered remaining fields as skipped. Verify both the saved profile and resulting plan.

4. **MAJOR — STILL OPEN: Up next can ignore restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation checks that profile and training reads have finished but not that they succeeded. A failed profile read is treated like an empty profile, so suggestions can omit saved “Go easy on” restrictions.  
   **Fix:** Suppress recommendations if either required read fails, show a retryable error, and generate suggestions only after both reads succeed.

5. **MAJOR — STILL OPEN: Clearing a dumbbell range leaves the old range in use.**  
   [useEquipmentEdit.ts:32](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:32)  
   The editor emits an empty value when the range is cleared or invalid, but the handler ignores it. The picker can continue offering weights from the old rack.  
   **Fix:** Save `null` and clear the remembered range when the input is cleared or invalid; prevent range-based choices until a valid range is saved.

6. **MAJOR — STILL OPEN: A fastest-distance record can cross an untimed auto-pause leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29)  
   On resuming from auto-pause, the tracker can add distance with unknown time without recording a break. The record calculation can then treat that leg as part of a continuous timed effort and display an unsupported record.  
   **Fix:** Persist a boundary for untimed legs and exclude efforts that cross it, including after the run is saved and reloaded.

7. **MAJOR — STILL OPEN: VoiceOver users may be unable to unlock or end a run.**  
   [HoldButton.tsx:24](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:24), [useHold.ts:54](/Users/rabah/projects/anygym/src/hooks/useHold.ts:54)  
   The controls require a sustained pointer or key hold and have no click activation path. A VoiceOver double-tap may therefore fail to activate them; Unlock is the sole control on the locked screen. **I could not verify the VoiceOver behavior on an iPhone.**  
   **Fix:** Provide an accessible activation path with an End or Unlock confirmation and Cancel, retain the touch hold, and verify both actions with VoiceOver on an iPhone.

**Test blind spots**

8. **MAJOR — A mock bypasses the active-gym subscription.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces Dexie `liveQuery`, never executes its query, and supplies gym updates manually. A broken real subscription could leave the old gym’s equipment on screen while this test passes.  
   **Add:** Mount a consumer with real React and Dexie against a test database, switch gyms through the real helper, and assert that both the displayed gym and equipment update without remounting.

9. **MAJOR — Known auto-pause record failures do not fail the suite.**  
   [codex-tfa-auto-pause-efforts.test.ts:26](/Users/rabah/projects/anygym/src/lib/run/__tests__/codex-tfa-auto-pause-efforts.test.ts:26) uses `it.fails` for the record and ghost cases. A 5 km result that includes stopped time can therefore coexist with a green suite.  
   **Add:** After the fix, turn both into ordinary passing tests. Add a saved-and-reloaded run whose apparent speed is plausible across an untimed resume leg, and assert that no record crosses that boundary.

10. **MINOR — The best-set unit test does not check the screen’s claim.**  
    [records.test.ts:56](/Users/rabah/projects/anygym/src/lib/__tests__/records.test.ts:56) checks the selector in isolation. The finish screen counts drop sets but the selector prefers normal work sets: 50 lb × 8 followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
    **Add:** Render [ExerciseList.tsx](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:38) with those two sets and assert that the count and best-set wording describe the same set population.

11. **MAJOR — SPEC 13 monkey coverage omits Run and most devices by default.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25), [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54)  
    Run is absent from the main-screen monkey list, and untagged tests do not run on Android or the 320 floor unless `PW_FULL_MATRIX=1`. A stuck Run sheet on a small Android screen could pass the default suite.  
    **Add:** Seeded 90-second Run-start and live-run cases with controlled geolocation, asserting that sheets close and controls remain usable. Run the UI suite across all seven projects in the required full-matrix check.

12. **MAJOR — The onboarding skip test misses preservation of selected answers.**  
    [intake-3.3.spec.ts:143](/Users/rabah/projects/anygym/tests/intake-3.3.spec.ts:143) taps Skip the rest without first selecting a restriction. It therefore passes even if that action deletes an answer.  
    **Add:** Select Knees, tap Skip the rest, finish onboarding, reload, and assert that the saved profile retains Knees and the resulting plan honors the restriction.

This was a read-only review. I did not run Vitest or Playwright because their configured workflows write artifacts, and I did not reproduce the timing or accessibility cases on a physical device.