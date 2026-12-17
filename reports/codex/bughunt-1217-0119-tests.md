The highest-risk issues I traced concern saved workout data and imported history. All product findings below appeared in earlier Codex reports and remain present in the current source. The cross-context races are source-traced; I did not reproduce their timing on a phone.

1. **MAJOR — STILL OPEN: Finish can omit a set submitted in another app context.** [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108)  
   A Log tap marks the draft locally before its journal write is registered. If another tab finishes the workout in that interval, Finish can save it without that set.  
   **Fix:** Register the submitted payload durably under the same cross-context session lock as Finish, checking that the workout is still active. Keep the row pending until registration succeeds; if Finish wins, retain the values and tell the user the Log was not accepted.

2. **MAJOR — STILL OPEN: A recovered, unsaved Log looks like an ordinary unchecked row.** [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256)  
   If iOS kills the app after a submission reaches the journal but before its set commits, recovery retains the values but does not tell the user that the earlier Log failed. The set is absent from history unless retried.  
   **Fix:** Carry the recovered submission status into the row and show “Not saved yet · Try again.” Retry the preserved submitted payload and clear the warning only after commit.

3. **MAJOR — STILL OPEN: Import can silently skip a different workout.** [importKnown.ts:73](/Users/rabah/projects/anygym/src/lib/import/importKnown.ts:73)  
   Import a Cable row session, then a separate file with a Seated cable row session containing the same sets, mapping both names to the same exercise. The fallback can classify the second session as already imported solely because its mapped exercise and sets match.  
   **Fix:** Hold this ambiguous match for user review instead of adding it to `already`; do not infer identity from exercise and sets alone.

4. **MAJOR — STILL OPEN: A stack picker offers unconfirmed pin weights.** [StackSelector.tsx:35](/Users/rabah/projects/anygym/src/components/load/StackSelector.tsx:35)  
   The selector uses the gym default step and initially leaves the question closed. On a machine with 10 lb increments, a 5 lb default can offer and save a nonexistent 35 lb pin.  
   **Fix:** Require confirmation of that machine’s increment before offering loggable pins; present the gym default as a suggestion.

5. **MAJOR — STILL OPEN: Clearing a dumbbell range can retain the old rack.** [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47)  
   An incomplete or invalid range produces an empty value that `onRange` ignores. The old range can remain in use, so the picker offers weights from the previous rack.  
   **Fix:** Clear the stored and remembered range when the input becomes incomplete or invalid, and prevent equipment confirmation until a valid range is saved or dumbbells are removed.

6. **MAJOR — STILL OPEN: A concurrent workout start can discard the Quick builder’s picks.** [QuickScreen.tsx:245](/Users/rabah/projects/anygym/src/screens/quick/QuickScreen.tsx:245)  
   If another tab starts a workout after the active-session check but before `startBuilt`, the latter returns the existing workout. The app opens it without the promised message, leaving the builder’s choices behind.  
   **Fix:** Have `startBuilt` return whether it created the requested workout. If it returned an existing one, keep the builder and its picks open and show the in-progress message.

7. **MINOR — STILL OPEN: An accepted dumbbell weight can be shown as a different number.** [dumbbells.ts:23](/Users/rabah/projects/anygym/src/lib/load/dumbbells.ts:23), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A valid range of 2.5–3.75 lb in 0.625 lb steps includes 3.125 lb, but `formatAmount` displays it as 3.1 lb. The stored value and displayed weight disagree.  
   **Fix:** Preserve exact precision for entered rack weights; round only explicitly approximate conversions.

**Test blind spots**

8. **MAJOR — The default Playwright run does not exercise every UI test on the SPEC 13.4 matrix.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   Only `@matrix` tests run on Android and the 320-wide project unless `PW_FULL_MATRIX=1` is set; individual tests can also override the project viewport, as in [codex-week-finish-offline-art.spec.ts:4](/Users/rabah/projects/anygym/tests/codex-week-finish-offline-art.spec.ts:4). A Finish control clipped at 320 px could therefore pass that nominally matrix-tagged test at 393 px.  
   **Test to add:** Run the full suite with `PW_FULL_MATRIX=1` in the required gate, remove fixed viewport overrides from matrix tests, and assert the Finish action’s bounding box is inside the actual project viewport and reachable on each device.

9. **MAJOR — The console guard can hide an application CSP failure.** [fixtures.ts:219](/Users/rabah/projects/anygym/tests/fixtures.ts:219)  
   The guard suppresses every console message matching the inline-style CSP wording, regardless of whether Playwright’s screenshot or app code caused it. The separate CSP traversal covers selected flows, not every interaction. An app component injecting a blocked style during a different flow could therefore pass the SPEC 13.3 zero-error guard.  
   **Test to add:** In the harness tests, inject a blocked inline style from page code outside a screenshot and assert the guarded test fails. Narrow suppression to the screenshot operation, or collect and fail on app-originated `securitypolicyviolation` events.

10. **MAJOR — The first-offline-demo regression is an expected failure.** [codex-tfa-first-offline-demo.spec.ts:6](/Users/rabah/projects/anygym/tests/codex-tfa-first-offline-demo.spec.ts:6)  
    An unvisited exercise’s missing frames can make the assertion fail while the suite reports the expected failure. The current photo warmer still selects plan photos only ([useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)).  
    **Test to add:** Once the offline download is fixed, remove `test.fail`, wait for the app’s offline download to complete, take a fresh install offline, open an unvisited Quick exercise, and assert both images have a nonzero `naturalWidth` on every matrix device.

11. **MINOR — One solver assertion shares the implementation’s arithmetic.** [load.test.ts:174](/Users/rabah/projects/anygym/src/lib/__tests__/load.test.ts:174), [solver.ts:132](/Users/rabah/projects/anygym/src/lib/load/solver.ts:132)  
    The sleeve test compares the solver’s returned total with `sumLoad`, which the solver itself uses to produce that total. A shared error in collar or side-count arithmetic could satisfy both sides. Other solver tests do use independent brute-force checks, so this is a gap in this particular assertion, not the whole suite.  
    **Test to add:** For a one-horn machine with a 20 lb base, two 45 lb plates and no collars, assert the returned loading totals exactly **110 lb**, computed independently in the test; also assert the plate list and sleeve fit.

This was a read-only, targeted review, not an exhaustive audit of every source file and test. I did not run the suites: their normal commands build and write test artifacts, which conflicts with the requested read-only review and the current filesystem permissions. Physical iPhone behavior remains unverified.