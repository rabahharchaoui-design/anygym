STATUS: HANDLED by Claude Dec 28: (3) and (5) are fixed and merged into s4-run today (d3e21f87, 79f93c81; next deploy). (1) and (2), the intake redo, go to a builder now, tests first. (4) is on the open list.

I found five issues in completed functionality. All were reported earlier and remain visible in the current source; two need reproduction or a product decision before their precise fix is settled.

1. **MAJOR — STILL OPEN: Redoing intake can leave the plan and gym equipment in disagreement.** [intake.ts:124](/Users/rabah/projects/anygym/src/db/intake.ts:124)  
   After a workout has been started at a full gym, a user can redo intake and choose an equipment-free home setup. The plan uses the new answers, but the `!used` condition keeps the active gym’s old equipment. Subsequent exercise choices can therefore assume equipment the user does not have.  
   **Fix:** Apply explicitly changed place and equipment answers to the active gym while retaining its history, or require selection or creation of a matching gym before accepting the plan. The product choice needs to be settled first.

2. **MAJOR — STILL OPEN: A failed read opens a blank intake redo.** [IntakeScreen.tsx:140](/Users/rabah/projects/anygym/src/screens/intake/IntakeScreen.tsx:140)  
   If loading the saved answers, gym, or redo draft fails, the catch opens an empty funnel. The user can proceed without the existing information needed to rebuild their plan, and the fallback can replace a saved draft.  
   **Fix:** Keep the redo closed on failure, show an explanation and Retry, and write no fallback draft. Retry all required reads before opening the form.

3. **MAJOR — STILL OPEN, not reproduced: Sliding off a plate may still add weight.** [PlateDiagram.tsx:306](/Users/rabah/projects/anygym/src/components/load/PlateDiagram.tsx:306)  
   The long-press timer adds two plates after 400 ms without checking pointer movement. On a touch browser that retains pointer capture, a user who touches a plate, slides away and holds can get an unintended load change. The source supports this scenario, but it needs an iPhone WebKit reproduction.  
   **Fix:** Record the starting pointer position, cancel the timer when movement exceeds a small threshold or leaves the button bounds, and suppress the click after a canceled gesture.

4. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [profilePhoto.ts:12](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   Remove a photo, choose another, then tap the removal toast’s Undo: the old photo is saved over the newer choice.  
   **Fix:** Restore the removed photo in a transaction only if the photo row is still absent. If a newer photo exists, keep it and tell the user Undo could not restore the old one.

5. **MINOR — STILL OPEN: The unavailable-weight message can misstate a dumbbell weight.** [exerciseLoad.ts:306](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:306)  
   If the previous set used 30 lb in each hand and today’s rack cannot make it, Last time can say “60 lb cannot be made exactly.” The message gives the pair total without identifying it as such, while the picker uses weight per hand. The refusal does not save a wrong load.  
   **Fix:** For `dumbbell_each`, format the held weight per dumbbell and append “each”; retain total formatting for loads entered as totals.

**Test blind spots**

- **The intake unit test codifies the equipment mismatch.** [intake-3.3.test.ts:98](/Users/rabah/projects/anygym/src/db/__tests__/intake-3.3.test.ts:98) expects a used full gym to keep its equipment after answers change to outdoors with none. A generated plan and active gym can disagree while the test passes. Add an end-to-end test that completes intake at a full gym, logs a workout, redoes intake with no equipment, accepts the plan, and checks that the plan and selected gym agree. Revise the unit expectation once the product behavior is decided.

- **A GPS test mocks away the lifecycle it cannot assess.** [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8) replaces `useEffect` with a no-op. Its retry tests pass even if a watch leaks on unmount or is mishandled when the app backgrounds. Add a real mounted-hook test with mocked geolocation: start a watch, dispatch hidden and visible `visibilitychange` events, assert the old watch is cleared and a new one starts, then unmount and assert the active watch is cleared.

- **The offline journey fetches screen chunks before disconnecting.** [ship-7.3.spec.ts:40](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:40) calls `idleScreensLoaded`, which imports those chunks online ([offline.ts:33](/Users/rabah/projects/anygym/tests/helpers/offline.ts:33)). A missing precache entry could pass because the browser already fetched the screen. Add a test with a fresh browser context: wait for service-worker installation without importing the screens, go offline, then open an unvisited screen and assert it loads without failed app-file requests.

- **The plate-target assertion permits targets below SPEC 13’s 48 pt minimum.** [picture-2.0d.spec.ts:266](/Users/rabah/projects/anygym/tests/picture-2.0d.spec.ts:266) explicitly accepts smaller widths. Seven narrow targets can pass while a user has difficulty selecting the intended plate. Add a 320-pixel test that measures every tray button’s actual hit box, asserts at least 48 × 48 pt, and verifies each is reachable. Resolve the single-row constraint with a layout that preserves those hit boxes.

- **The full device matrix is not the default or CI coverage.** [playwright.config.ts:52](/Users/rabah/projects/anygym/playwright.config.ts:52) limits Android and the 320-pixel project to `@matrix` tests unless `PW_FULL_MATRIX` is set; CI runs the iPhone 15 golden suite ([deploy.yml:63](/Users/rabah/projects/anygym/.github/workflows/deploy.yml:63)). A non-tagged flow broken only on compact Android can pass both. Add a merge-gate job running every UI test with `PW_FULL_MATRIX=1` on the seven SPEC 13.4 projects.

This was a focused, read-only source and test review, including recent reports and the consolidated open-bug list; it was not an exhaustive reading of the full report archive or all tests. I did not run the app or test suites because their normal workflows write build or test artifacts. The required status command also could not write its log in the read-only environment. No files were edited.