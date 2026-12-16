I found five issues in completed features and four test blind spots. All were reported earlier and remain **STILL OPEN** in the source reviewed. The failure and concurrency scenarios are source-traced; I did not reproduce them on a phone.

1. **MAJOR — STILL OPEN: A distinct imported workout can be silently skipped.** [importKnown.ts:75](/Users/rabah/projects/anygym/src/lib/import/importKnown.ts:75)  
   When no hash matches, the fallback treats the same exercise and sets as proof of an earlier import. Two distinct workouts can both contain three squat sets of 10 at 135 lb, so the second can disappear from the import.  
   **Fix:** Treat this fallback as ambiguous and hold it for review; do not mark it already imported without evidence of the same session.

2. **MAJOR — STILL OPEN: Finish can miss a set submitted in another app context.** [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108)  
   Log can appear checked before its submission reaches the shared journal. If another context finishes the workout in that interval, the finished workout can omit the set.  
   **Fix:** Register each submission durably under the same cross-context session lock used by Finish, checking that the session is still active. Keep the row visibly pending until registration succeeds.

3. **MAJOR — STILL OPEN: An update takeover can strand an active workout on old files.** [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99)  
   A workout can start between applying an update and the takeover activity check. Reload then waits for the workout to finish, although the old cached files may already be gone; a later lazy-loaded screen can fail.  
   **Fix:** Coordinate activity start and update application so they cannot cross that boundary. If takeover has already occurred, recover the durable workout state through a safe reload.

4. **MAJOR — STILL OPEN: Run controls remain usable while End saves.** [runEngine.ts:336](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:336), [LiveControls.tsx:46](/Users/rabah/projects/anygym/src/screens/run/LiveControls.tsx:46)  
   End snapshots the run and stops tracking before the save completes, while Pause or Resume remains available. During a slow write, the runner can believe tracking resumed, then have the earlier snapshot replace that state.  
   **Fix:** Set an `ending` state synchronously and disable Pause, Resume and End until the write resolves. On failure, restore a clearly paused, retryable run.

5. **MAJOR — STILL OPEN: An incomplete dumbbell range can leave the old rack confirmed.** [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31)  
   The gym check ignores an incomplete range and bases “Looks right” on the previously saved range. The user can confirm the gym and later see weights from its old rack.  
   **Fix:** Clear the saved and remembered range when it becomes incomplete or invalid, and disable confirmation until a valid range is saved or dumbbells are removed.

**Test blind spots**

6. **MAJOR — STILL OPEN: Most UI tests do not run on Android or the 320-wide floor by default.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50), [codex-tfa-builder-budget-change.spec.ts:6](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:6)  
   The default projects select only `@matrix` tests on those devices, and the cited tagged test overrides the viewport to 393 pixels. A control clipped only at 320 pixels can pass.  
   **Test to add:** Run the full suite with `PW_FULL_MATRIX=1` in CI; remove fixed viewport overrides from matrix tests and assert the actual project viewport before each flow.

7. **MAJOR — STILL OPEN: The monkey test does not exercise finger swipes or Run.** [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
   Swipes are mouse drags, and Run start and live Run are absent from the screen list. A touch-action regression that prevents finger scrolling could pass.  
   **Test to add:** Generate touch gestures supported by each browser, first prove a known scrollable area moves, then run the 90-second monkey on Run start and live Run across the matrix and assert navigation and controls still respond.

8. **MAJOR — STILL OPEN: An expected-failure test can fail before reaching its target.** [codex-tfa-builder-budget-change.spec.ts:9](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:9)  
   `test.fail()` accepts an unrelated setup failure, such as failing to open the builder, so the test can report the expected outcome without checking the budget bug.  
   **Test to add:** Once fixed, make this a normal passing test: select a workout estimated above 17 minutes, change the budget to 15 minutes, and assert that no active session is created until the excess is resolved.

9. **MINOR — STILL OPEN: The map fixture mocks away the live integration.** [fixtures.ts:51](/Users/rabah/projects/anygym/tests/fixtures.ts:51)  
   A tile endpoint, CORS or response change can break the online map while tests using stubbed responses pass.  
   **Test to add:** In a separately invoked live integration suite, open Run against the real tile service and assert successful map loading, visible tiles and attribution. Retain the deterministic offline tests.

This was a read-only review, not an exhaustive audit of every source and test file. I did not run Vitest or Playwright because their normal runners write artifacts; I made no device-level claims about GPS, VoiceOver or iOS lifecycle behavior.