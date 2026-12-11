I found **six product issues** in completed features and **three test blind spots**. All nine were reported earlier and remain **STILL OPEN** in the current source. The saving races are source-traced; I did not reproduce them. I did not edit files or run the test suites, whose configured workflows write artifacts.

1. **MAJOR — STILL OPEN: Finish can omit a submitted set.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113)  
   A Log is marked submitted before its IndexedDB registration completes. If another app context finishes during that interval, the saved workout can omit the set and the delayed Log encounters an ended workout. This narrow cross-context race has not been reproduced in this review.  
   **Fix:** Under the same session lock used by Finish, verify the workout is active and durably register the submission. Make Finish refuse unresolved registrations and show the check as pending until registration succeeds.

2. **MAJOR — STILL OPEN: Finish can treat another submission’s receipt as proof.**  
   [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   The journal check accepts any saved set or receipt with the same ID. If overlapping contexts submit different values under that ID, a receipt for one payload can satisfy this check for the other. The separate draft-mirror check now compares payloads, but the journal check still relies on ID alone; the precise interleaving needs reproduction.  
   **Fix:** Reconcile each journal payload against the receipt or saved set using the existing fingerprint and lineage rules. Treat mismatched or unknown evidence as unresolved and retain the submission for retry.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If the app is killed after a Log reaches the journal but before the set commits, recovery preserves the values but presents an ordinary unchecked row. The lifter may believe the earlier check was saved; the set is absent until retried. Finish separately detects unresolved submissions.  
   **Fix:** Carry recovered submission status into the row, show “Not saved yet · Try again,” and clear that state only after the preserved payload commits or is explicitly cancelled.

4. **MAJOR — STILL OPEN: The gym check can retain a cleared dumbbell range.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   Clearing or invalidating the range emits an empty value, which `onRange` ignores. The old rack remains saved, and “Looks right” can remain enabled, so later choices can use weights the lifter removed.  
   **Fix:** Route an empty or invalid range through `clearRange`, clear the remembered range, and disable “Looks right” until a valid range is saved or dumbbells are turned off.

5. **MINOR — STILL OPEN: The finish screen can name the wrong best set.**  
   [ExerciseList.tsx:22](/Users/rabah/projects/anygym/src/screens/workout/finish/ExerciseList.tsx:22), [records.ts:76](/Users/rabah/projects/anygym/src/lib/records.ts:76)  
   The finish screen counts all non-warmup sets, but `bestSetOf` prefers normal work sets whenever one exists. For 50 lb × 8 followed by a 60 lb × 8 drop set, the screen can say “2 sets · best 50 lb × 8.”  
   **Fix:** Select the best from the same non-warmup set population used for the displayed count, or explicitly label a narrower population if that is the intended product rule.

6. **MINOR — STILL OPEN: VoiceOver misses the previous result on a logged row.**  
   [SetRows.tsx:113](/Users/rabah/projects/anygym/src/screens/workout/SetRows.tsx:113)  
   The row visibly shows Last time, but its accessible label replaces the children and omits that value. A VoiceOver user cannot read the previous result from the logged row.  
   **Fix:** Include the previous result in the button’s accessible name, labelled “Last time,” when it exists. I have not verified this on an iPhone.

**Test blind spots**

7. **MAJOR — STILL OPEN: The active-gym test mocks away the subscription it claims to cover.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces `liveQuery` without executing its query and manually supplies the next gym. A broken real subscription could leave the previous gym and equipment visible while this test passes.  
   **Test to add:** Mount a consumer with real React and Dexie against a test database. Switch from a gym with a barbell to one with dumbbells through the real helper; assert that both the name and equipment update without remounting.

8. **MAJOR — STILL OPEN: SPEC 13 monkey coverage omits Run and the default device matrix is partial.**  
   [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28), [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   Run is missing from the main-screen monkey cases, and untagged tests run on Android and the 320-width floor only with `PW_FULL_MATRIX=1`. A stuck Run sheet on a small Android screen could escape the default checks.  
   **Test to add:** Add seeded 90-second Run-start and live-run monkey cases with controlled geolocation. Assert that sheets close, primary controls remain usable, and the error collector stays empty. Run every UI spec on all seven projects in the required full-matrix check.

9. **MINOR — STILL OPEN: The best-set test checks the selector’s rule, not the screen’s claim.**  
   [records.test.ts:56](/Users/rabah/projects/anygym/src/lib/__tests__/records.test.ts:56) confirms that `bestSetOf` prefers normal work sets, but never compares that selection with the finish screen’s non-warmup count. The 50 lb normal set plus 60 lb drop set above passes the selector test while producing a misleading summary.  
   **Test to add:** Render `ExerciseList` with those two sets and assert that the displayed “2 sets” and “best 60 lb × 8” describe the same population.

Several earlier findings no longer match this checkout: the intake skip preserves selected answers, Quick search carries builder selections, Up next handles failed reads, and the run code records auto-pause boundaries. I have therefore omitted those reports rather than calling them open.