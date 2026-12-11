I found five issues in completed features that remain open, plus four test blind spots. The two Finish findings are source-traced concurrency risks; I did not reproduce their timing.

1. **MAJOR — STILL OPEN: Finish can omit a checked set.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:222](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:222), [workoutFinish.ts:103](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:103)  
   The row appears checked before its journal registration is guaranteed durable. If another app context finishes in that interval, it can save the workout without that set; the delayed Log then encounters an ended workout.  
   **Fix:** Register each submission durably under the same cross-context session lock as Finish, checking that the workout is active. Keep the check visibly pending until registration succeeds, and have Finish refuse unresolved registrations.

2. **MAJOR — STILL OPEN: Finish can accept the wrong set values as proof of saving.**  
   [workoutFinish.ts:82](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:82)  
   Finish accepts a set or receipt with the same ID without comparing its payload. If two contexts submit 53 lb and 73 lb under that ID, the 53 lb receipt can allow Finish while the 73 lb submission remains unsaved.  
   **Fix:** Compare the submitted payload fingerprint with the committed set or receipt using the existing conflict and lineage rules. Keep mismatched or unknown payloads unresolved and retryable.

3. **MAJOR — STILL OPEN: Search discards the Quick builder’s selections.**  
   [QuickScreen.tsx:216](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:216)  
   After the user adds an exercise and selects a duration in the builder, “Search the list” starts or opens a workout without transferring those choices. The user must rebuild the selection.  
   **Fix:** Carry the builder’s selected exercises, order, prescriptions, and time budget into the workout before opening search.

4. **MAJOR — STILL OPEN: Clearing a dumbbell range can leave the old rack in use.**  
   [GymCheck.tsx:38](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:38), [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   During a gym check, an incomplete range is ignored. “Looks right” can stay enabled because the previous range remains saved, and the picker can offer weights from that old rack.  
   **Fix:** Route a cleared or invalid range through `clearRange`, clear the remembered range, and disable confirmation until a valid range is saved or dumbbells are turned off.

5. **MAJOR — STILL OPEN: A fastest-mile record can include an untimed leg.**  
   [tracker.ts:273](/Users/rabah/projects/anygym/src/lib/gps/tracker.ts:273), [efforts.ts:100](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:100)  
   On leaving auto-pause, the tracker can add distance with unknown time without recording a break. The record calculation can then award a fastest mile across that leg.  
   **Fix:** Persist a boundary for the untimed leg and exclude efforts crossing it, including after saving and reloading. An ordinary Vitest case already captures this counterexample at [codex-tfa-untimed-resume-record.test.ts:10](/Users/rabah/projects/anygym/src/lib/run/__tests__/codex-tfa-untimed-resume-record.test.ts:10).

**Test blind spots**

6. **MAJOR — STILL OPEN: A mock bypasses the real active-gym subscription.**  
   [codex-cover-useActiveGym.test.ts:15](/Users/rabah/projects/anygym/src/db/__tests__/codex-cover-useActiveGym.test.ts:15) replaces `liveQuery` without executing its query and manually delivers updates. A broken query could leave the previous gym’s equipment displayed while this test passes.  
   **Test to add:** Mount a real React consumer against a test Dexie database, switch from a gym with a barbell to one without it through the real helper, and assert that the displayed gym and equipment both update without remounting.

7. **MAJOR — STILL OPEN: An expected failure makes the builder regression green.**  
   [codex-tfa-builder-search.spec.ts:9](/Users/rabah/projects/anygym/tests/codex-tfa-builder-search.spec.ts:9) uses `test.fail()`, so the loss in finding 3 does not fail the suite.  
   **Test to add:** After fixing the behavior, remove `test.fail()` and retain the assertions that the session contains both the builder pick and searched exercise and retains the 45-minute budget. Remove the fixed viewport override so the configured devices are exercised.

8. **MAJOR — STILL OPEN: SPEC 13 monkey coverage omits Run and the default matrix is partial.**  
   [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28), [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54)  
   Run is absent from the monkey screen list. Untagged tests also run on Android and the 320-width floor only when `PW_FULL_MATRIX=1`. A stuck Run sheet on a small device could escape the default checks.  
   **Test to add:** Add seeded 90-second Run setup and live-run monkey cases with controlled geolocation, checking that sheets close and primary controls remain usable. Run every UI spec on all seven configured projects in the required matrix check.

9. **MINOR — A gear-choice assertion uses its own output as the expected answer.**  
   [quickReview-q5.test.ts:156](/Users/rabah/projects/anygym/src/lib/__tests__/quickReview-q5.test.ts:156) checks that the returned choices preserve gym order, but builds the expected list by filtering with the returned choices. If a regression drops every eligible choice except the one switched off, that assertion can still pass.  
   **Test to add:** Construct a gym and workout with two independently specified eligible gear choices, switch the first off, and assert the exact ordered list still contains both choices, including the switched-off one.

I omitted a previously reported Up next read-error finding because the current source now checks read errors and suppresses suggestions. This was a read-only review: I did not run Vitest or Playwright because their configured workflows write artifacts, and I did not verify physical iPhone behavior. No files were edited.