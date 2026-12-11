I found seven product issues in completed features and four test blind spots. The product issues were reported earlier and remain **STILL OPEN** in the source reviewed at `619f0dce`. The two cross-context saving races are source-level findings; I did not reproduce their timing on a device.

**Product findings**

1. **MAJOR — STILL OPEN: Finish can omit a set checked in another context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   A check appears before its submission is durably journaled. If another context finishes in that interval, it can finish without the set; the delayed submission then finds an ended workout.  
   **Fix:** Admit and durably register submissions under the same cross-context session lock as Finish, checking that the session is active. Make Finish refuse unresolved registrations and show the check as pending until admission succeeds.

2. **MAJOR — STILL OPEN: Finish can accept the wrong values as proof of a save.**  
   [workoutFinish.ts:74](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:74)  
   Finish treats a submitted draft as resolved if a set or receipt has the same ID, without comparing values. If two contexts submit 53 lb and 73 lb under that ID, the 53 lb receipt can allow Finish while the 73 lb submission remains unsaved.  
   **Fix:** Compare the submitted payload fingerprint with the saved set or receipt using the existing conflict and lineage rules. Keep mismatched or unproven submissions unresolved and retryable.

3. **MAJOR — STILL OPEN: An interrupted set returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app is killed after journaling a check but before the set commits, recovery preserves its values but presents an ordinary unchecked row. The lifter may believe the earlier check recorded it. Finish separately detects unresolved submissions.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Clear the warning only when the preserved payload commits or is explicitly cancelled.

4. **MAJOR — STILL OPEN: Quick builder search loses the exercises already picked.**  
   [QuickScreen.tsx:213](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:213), [QuickScreen.tsx:228](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:228)  
   After adding exercises in the swipe builder, tapping “Search the list” starts or opens a workout without transferring the builder’s selections or chosen duration.  
   **Fix:** Carry the builder’s selected exercises and duration into the search flow, then save them together with anything selected in search.

5. **MAJOR — STILL OPEN: Up next can ignore saved restrictions after a read failure.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32)  
   The recommendation waits for profile and training reads to finish but does not check whether they succeeded. A failed profile read can be treated as an empty profile, so suggestions can disregard “Go easy on” choices.  
   **Fix:** Suppress suggestions when either required read fails, offer a retry, and calculate them only after both reads succeed.

6. **MAJOR — STILL OPEN: Clearing a dumbbell range in Gym check leaves the old rack in use.**  
   [GymCheck.tsx:35](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:35), [useEquipmentEdit.ts:39](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:39)  
   An incomplete range is ignored, leaving the previous range saved and “Looks right” potentially enabled. The weight picker can then offer dumbbells the lifter tried to remove.  
   **Fix:** Route a cleared or incomplete range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

7. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The count includes drop sets, but the best-set selector excludes them when a normal work set exists. A 50 lb × 8 work set followed by a 60 lb × 8 drop set can read “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warm-up sets included in the count, or explicitly label it as the best normal work set.

**Test blind spots**

8. **MAJOR — The active-gym test mocks away the subscription it needs to verify.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces Dexie `liveQuery`, never runs its query, and supplies updates manually. A broken subscription could leave the previous gym’s equipment on screen while this test passes.  
   **Test to add:** Mount a real React consumer against a test Dexie database, switch gyms through the real helper, and assert that the displayed gym *and its equipment* update without remounting.

9. **MAJOR — SPEC 13 monkey coverage omits Run and most devices by default.**  
   [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25), [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54)  
   Run is absent from the screen list, and untagged tests run on Android and the 320 floor only with `PW_FULL_MATRIX=1`. For example, a Run sheet stuck after a swipe on a small Android phone could pass the default suite.  
   **Test to add:** Add seeded 90-second Run-start and live-run monkey cases with controlled geolocation. Assert that sheets can close, controls remain usable, and the error collector is empty. Run the UI suite across all seven projects in the required full-matrix check.

10. **MINOR — The best-set test checks the selector but misses the screen’s claim.**  
    [records.test.ts:56](/Users/rabah/projects/anygym/src/lib/__tests__/records.test.ts:56) tests `bestSetOf` in isolation; it does not check that the finish screen counts the same population of sets. The 50 lb work set and 60 lb drop set in finding 7 are a counterexample.  
    **Test to add:** Render `ExerciseList` with those two sets and assert that its count and “best” wording describe the same set population.

11. **MINOR — Map tests substitute empty tiles, masking integration failures.**  
    [fixtures.ts:51](/Users/rabah/projects/anygym/tests/fixtures.ts:51), [tiles.ts:1](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:1)  
    The normal suite blocks the real tile host; the loading stub returns empty tiles and blocks service workers. A changed tile response or a failure involving the service worker could leave the real map blank while stubbed tests pass.  
    **Test to add:** Add an isolated integration check using a representative recorded tile response with the service worker enabled, asserting visible map features and route rendering. Separately run an authorized live-host smoke check for the deployed app; keep ordinary tests network-isolated.

This was a read-only source and test review. I did not run Vitest or Playwright because their configured workflows write artifacts, and I did not perform physical iPhone, VoiceOver, or GPS testing.