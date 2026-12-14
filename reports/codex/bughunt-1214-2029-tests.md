I found seven issues in completed features and five test blind spots. All seven issues were reported previously and are **STILL OPEN** in the source reviewed. The concurrency and storage-failure cases are source-traced; I did not reproduce them on a phone.

1. **MAJOR — STILL OPEN: Finish can miss a set submitted in another app context.** [useLogRow.ts:49](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:49), [workoutFinish.ts:108](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:108). A Log tap can appear checked before the submission reaches the shared journal. If another context finishes the workout in that interval, Finish can save without the set.  
   **Fix:** Admit each submission under the same cross-context session lock as Finish. While holding it, verify the session is active and durably register the submitted payload. Keep the row visibly pending until registration succeeds.

2. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.** [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:239](/Users/rabah/projects/anygym/src/lib/setTable.ts:239). If the app closes after a submission is journaled but before its set commits, recovery preserves the values as an ordinary unchecked row. The lifter may believe the earlier tap recorded it; it is absent from history unless retried.  
   **Fix:** Carry the recovered submission status into the row, show “Not saved yet · Try again,” and retry the original submitted payload. Clear the warning only after it commits or is explicitly cancelled.

3. **MAJOR — STILL OPEN: An update takeover can block a workout screen.** [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:99](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:99). If a workout starts after an update is applied but before takeover checks activity, the page defers its reload even though old cached files can be gone. A later lazy-loaded screen, potentially Finish, can fail to load.  
   **Fix:** Coordinate activity start and update application so they cannot cross this boundary. If takeover has already happened, safely reload into the new version with durable workout state restored. Test that exact ordering.

4. **MAJOR — STILL OPEN: A backup taken during a run silently loses that run on restore.** [backup.ts:38](/Users/rabah/projects/anygym/src/db/backup.ts:38). The backup can contain an active run, but restore filters it out, including its recorded route.  
   **Fix:** Either restore the run as recoverable and paused, or prevent export during an active run with a clear instruction to finish it first.

5. **MAJOR — STILL OPEN: Run controls remain active while End is saving.** [runEngine.ts:321](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:321), [runEngine.ts:336](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:336), [LiveControls.tsx:46](/Users/rabah/projects/anygym/src/screens/run/LiveControls.tsx:46). End captures a snapshot and detaches tracking while awaiting storage, but the controls remain usable. During a slow save, a user can tap Resume and believe tracking has resumed; the earlier snapshot can then replace the live state.  
   **Fix:** Set an `ending` state synchronously, disable Pause, Resume and End until the write resolves, and restore a clearly paused, retryable state if it fails.

6. **MAJOR — STILL OPEN: A failed first run save is initially silent.** [runEngine.ts:307](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:307). If the initial save and its retry fail, the engine marks the run dirty but does not set the visible autosave failure flag. The runner can leave before a later failure reveals that the run was not saved.  
   **Fix:** Set `autosaveFailed` when the initial save fails, retain the retry, and clear the warning only after a successful save.

7. **MAJOR — STILL OPEN: Clearing the dumbbell range can leave the old rack in use.** [useEquipmentEdit.ts:47](/Users/rabah/projects/anygym/src/components/gym/useEquipmentEdit.ts:47), [GymCheck.tsx:31](/Users/rabah/projects/anygym/src/components/gym/GymCheck.tsx:31). In the gym check, an incomplete range is ignored and the old saved range can keep “Looks right” enabled. The picker can then offer weights from the old rack.  
   **Fix:** Clear the saved and remembered range when the fields become incomplete or invalid. Disable confirmation until a valid range is saved or dumbbells are removed.

**Test blind spots**

8. **MAJOR — STILL OPEN: The default UI suite omits most tests on Android and the 320-width floor.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50), [codex-tfa-builder-budget-change.spec.ts:6](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:6). Only `@matrix` tests run on those projects by default; the cited tagged test also overrides every project’s viewport to 393 pixels. A button clipped only at 320 pixels can pass.  
   **Test to add:** Run the full matrix in CI, remove fixed viewport overrides from matrix tests, and assert each project’s actual viewport before exercising its flow.

9. **MAJOR — STILL OPEN: Monkey “swipes” use a mouse, and Run is omitted.** [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28). A `touch-action` regression can prevent finger scrolling while mouse drags pass; neither Run start nor live Run receives the required main-screen monkey exercise.  
   **Test to add:** Send touch gestures supported by each browser, first assert a known scrollable area moves, then run 90 seconds on Run start and live Run across the matrix and verify controls and navigation still respond.

10. **MAJOR — STILL OPEN: An expected failure can pass before reaching its target.** [codex-tfa-builder-budget-change.spec.ts:9](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:9). `test.fail()` accepts an unrelated setup failure—for example, failure to open the builder—as the expected failure, so it gives no assurance about the budget behavior.  
    **Test to add:** After fixing the budget issue, make this a normal passing test: establish a selection estimated over 17 minutes, switch to 15 minutes, and assert no active session is created until the excess is resolved.

11. **MINOR: The normal Playwright fixture mocks away the live map integration.** [fixtures.ts:51](/Users/rabah/projects/anygym/tests/fixtures.ts:51). A tile-service endpoint, CORS or response change can break the online map while stubbed map tests pass.  
    **Test to add:** In a separately invoked live integration suite, open Run against the real tile service, wait for successful map loading, and assert visible tiles and attribution. Keep the deterministic offline suite.

12. **MINOR: A Vitest assertion compares the drawing function with itself.** [art.test.ts:18](/Users/rabah/projects/anygym/src/ui/art/__tests__/art.test.ts:18). A deterministic implementation returning four empty paths would satisfy the equality and length checks while producing no medallion.  
    **Test to add:** For a fixed center and radius, independently assert that each returned path is nonempty and closed, has finite coordinates, and stays within the expected radius; include a known expected ring count.

This was a read-only review. I did not run Vitest or Playwright because their normal runners write artifacts, and I did not make visual, VoiceOver, GPS, or iOS lifecycle claims based on device testing.