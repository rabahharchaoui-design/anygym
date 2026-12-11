The highest-risk findings are two cross-context saving races and an exercise recommendation that can ignore a saved restriction after a read failure. All six product findings below were reported earlier and remain **STILL OPEN** in the current source. The concurrency and read-error cases are based on source inspection; I did not reproduce them on a device.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A row is marked submitted before its durable submission is registered. If another app context finishes the workout in that interval, Finish can complete without the set; the delayed submission then finds an ended workout.  
   **Fix:** Register the submission durably under the same session lock used by Finish, checking that the workout is active. Finish must refuse unresolved registrations, and Finish Undo must preserve them.

2. **MAJOR — STILL OPEN: Finish can accept different values as proof that a set saved.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish treats a submission as resolved when a set or receipt has the same ID, without comparing the values. If two contexts submit 53 lb and 73 lb under that ID, the 53 lb receipt can stand in for the unsaved 73 lb submission.  
   **Fix:** Compare the submitted payload with the committed set or receipt using the existing fingerprint and lineage rules. Keep mismatched or unknown payloads unresolved and retryable.

3. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation waits for profile and training reads to finish but does not check whether they succeeded. A failed profile read can be treated as an empty profile, so suggestions may disregard “Go easy on” restrictions.  
   **Fix:** Suppress recommendations when either required read fails, show a retryable error, and generate ideas only after both reads succeed.

4. **MAJOR — STILL OPEN: A fastest-distance record can cross an untimed auto-pause leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29)  
   When movement resumes after auto-pause, the tracker can add distance whose time is unknown without recording a break. The record calculation can treat it as part of a continuous timed effort and award an unsupported record.  
   **Fix:** Persist a boundary for the untimed leg and exclude efforts crossing it, including after the run is saved and reloaded.

5. **MAJOR — STILL OPEN: Clearing a dumbbell range during a gym check leaves the old range saved.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   Clearing or invalidating the range produces an empty value, which the gym-check handler ignores. “Looks right” can remain enabled and the picker can continue offering the old rack’s weights.  
   **Fix:** Route an empty or invalid range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are removed.

6. **MAJOR — STILL OPEN: Quick says an exercise is hidden even when saving fails.**  
   [useDeck.ts:150](/Users/rabah/projects/anygym/src/screens/quick/useDeck.ts:150)  
   A failed “Hide” write is swallowed while the card is removed and the app says it is hidden. The exercise can return later; Undo failures are swallowed too.  
   **Fix:** Await the preference write before confirming it, or roll back the optimistic change on failure. Show a retryable error for both Hide and Undo.

**Test blind spots**

7. **MAJOR — A mock bypasses the active-gym subscription.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces Dexie `liveQuery` and manually supplies updates without executing its query. A broken subscription could leave the previous gym’s equipment on screen while this test passes.  
   **Test to add:** Mount a consumer with real React and Dexie against a test database, switch gyms through the real helper, and assert that the displayed gym **and its equipment** update without remounting.

8. **MAJOR — Known run-record failures are expected to fail, so they do not make the suite red.**  
   [codex-tfa-auto-pause-efforts.test.ts:26](/Users/rabah/projects/anygym/src/lib/run/__tests__/codex-tfa-auto-pause-efforts.test.ts:26) uses `it.fails` for record and ghost cases. A 5 km result that includes stopped time can coexist with a green suite.  
   **Test to add:** After fixing the run logic, make those ordinary passing tests. Add a saved-and-reloaded run with an untimed resume leg whose apparent speed is plausible, and assert that no record crosses it.

9. **MAJOR — SPEC 13 monkey coverage omits Run and most devices by default.**  
   [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25), [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54)  
   Run is absent from the screen list, and untagged tests run on Android and the 320-width floor only with `PW_FULL_MATRIX=1`. A stuck Run sheet on a small Android screen could pass the default suite.  
   **Test to add:** Add seeded 90-second Run-start and live-run cases with controlled geolocation; assert sheets close and the controls remain usable. Run the UI suite on all seven projects in the required full-matrix check.

10. **MINOR — A selector test repeats the implementation’s definition without checking the screen’s claim.**  
    [records.test.ts:56](/Users/rabah/projects/anygym/src/lib/__tests__/records.test.ts:56), [ExerciseList.tsx:38](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:38)  
    The selector test verifies that normal work sets are preferred, while the screen counts all non-warm-up sets. With a 50 lb × 8 work set and a 60 lb × 8 drop set, the screen can describe two sets but call 50 lb the best.  
    **Test to add:** Render the finish exercise list with those sets and assert that its count and best-set wording use the same set population. Decide explicitly whether drop sets count for that displayed “best,” then make the assertion reflect that decision.

The prior “Skip the rest” answer-loss finding now has preservation logic, and the hold controls now have an assistive activation path, so I have not repeated them as open bugs. The latter still needs physical iPhone VoiceOver verification.

This was a read-only source and test review. I did not run Vitest or Playwright because their configured workflows write artifacts, and I did not verify behavior on a physical phone.