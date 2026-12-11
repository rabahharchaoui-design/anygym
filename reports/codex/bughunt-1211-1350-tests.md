The highest-risk findings concern set durability and recommendations made without the user’s saved restrictions. The issues below were reported before and remain **STILL OPEN** in the source reviewed. The two cross-context saving cases are source-level races; I did not reproduce their timing on a device.

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A check appears before its journal registration is guaranteed to reach IndexedDB. If another context finishes during that interval, it can finish without the set; the delayed write then encounters an ended workout.  
   **Fix:** Register submissions durably under the same cross-context session lock as Finish, while verifying the workout is active. Keep the check visibly pending until registration succeeds; Finish must refuse unresolved submissions and preserve them for Finish Undo.

2. **MAJOR — STILL OPEN: Finish can mistake different set values for a saved submission.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish accepts any set or receipt with the submitted ID without comparing its payload. If two contexts submit 53 lb and 73 lb under that ID, the 53 lb receipt can allow Finish while the 73 lb input remains unsaved.  
   **Fix:** Compare the submitted payload fingerprint with the saved set or receipt using the existing conflict and lineage rules. Keep mismatched or unknown payloads unresolved and retryable.

3. **MAJOR — STILL OPEN: Up next can ignore a saved restriction after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation waits for the profile and training reads to finish but does not check whether they succeeded. A failed profile read can be treated as an empty profile, so suggestions may disregard “Go easy on” choices.  
   **Fix:** Generate suggestions only after both reads succeed. On either failure, suppress the ideas and show a retry action for the failed read.

4. **MAJOR — STILL OPEN: Search loses the exercises already picked in the Quick builder.**  
   [QuickScreen.tsx:213](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:213)  
   After adding exercises to the swipe builder, “Search the list” opens a workout without transferring the picks or selected minutes. The lifter must rebuild the selection.  
   **Fix:** Carry the builder’s kept exercises, order, prescriptions and time budget into the workout before opening search.

5. **MAJOR — STILL OPEN: Clearing a dumbbell range in the gym check leaves the old range in use.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   An empty or invalid range is ignored. “Looks right” can remain enabled, and the picker can offer weights from the range the lifter just removed.  
   **Fix:** Route a cleared or invalid range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

6. **MAJOR — STILL OPEN: A fastest-distance record can cross an untimed auto-pause leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:100](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:100)  
   On leaving auto-pause, the tracker can add distance with unknown time while recording no break. A record calculation can treat that leg as part of a continuous timed effort and award an unsupported result.  
   **Fix:** Persist a boundary for the untimed leg and exclude efforts crossing it, including after saving and reloading the run. An ordinary Vitest case already asserts the mile counterexample at [codex-tfa-untimed-resume-record.test.ts:10](/Users/rabah/projects/anygym/src/lib/run/__tests__/codex-tfa-untimed-resume-record.test.ts:10); I did not run it in this review.

7. **MAJOR — STILL OPEN: An interrupted Log returns without a clear unsaved status.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app is killed after the submission reaches the journal but before the set commits, recovery preserves its values but presents an ordinary pending row. The lifter may believe the checked set was recorded. Finish separately checks for unresolved submissions.  
   **Fix:** Carry recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved payload and clear the warning only after commit or explicit cancellation.

**Test blind spots**

8. **MAJOR — A mock bypasses the active-gym subscription.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces Dexie `liveQuery` without executing its query and manually delivers updates. A broken query or subscription could leave the previous gym’s equipment on screen while this test passes.  
   **Test to add:** Mount a real React consumer using Dexie and a test database, switch gyms through the real helper, and assert that both the gym name and its equipment update without remounting.

9. **MAJOR — A known Quick-builder regression is marked as an expected failure.**  
   [codex-tfa-builder-search.spec.ts:9](/Users/rabah/projects/anygym/tests/codex-tfa-builder-search.spec.ts:9) calls `test.fail()`, so losing the kept exercise and 45-minute budget does not make the suite fail.  
   **Test to add:** Once finding 4 is fixed, remove `test.fail()` and retain the assertions that the saved session contains both the builder pick and searched exercise and has `timeBudgetMin: 45`. Remove the fixed viewport override so the test also exercises each configured device.

10. **MAJOR — SPEC 13 monkey coverage omits Run and defaults to a partial device matrix.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25), [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54)  
    Run is absent from the monkey screen list, and untagged UI tests run on Android and the 320-width floor only with `PW_FULL_MATRIX=1`. A stuck Run sheet on a small Android screen could therefore escape the default run.  
    **Test to add:** Add seeded 90-second Run setup and live-run monkey cases with controlled geolocation, asserting that sheets can close and primary controls remain usable. Make the required full-matrix check run every UI spec on all seven projects.

11. **MINOR — A selector assertion does not verify the finish screen’s “best set” claim.**  
    [records.test.ts:56](/Users/rabah/projects/anygym/src/lib/__tests__/records.test.ts:56), [ExerciseList.tsx:38](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:38)  
    The selector test checks the helper in isolation, while the screen counts non-warm-up sets. With a 50 lb × 8 work set and a 60 lb × 8 drop set, the displayed count and best-set selection can describe different populations. Whether drop sets should count as the displayed best needs a product decision.  
    **Test to add:** Render the finish exercise list with those two sets and assert the count and best-set text against the chosen rule.

This was a read-only source and test review; I did not run Vitest or Playwright because their configured workflows write artifacts. The required status script also could not create its log under the read-only sandbox. No physical iPhone behavior was verified.