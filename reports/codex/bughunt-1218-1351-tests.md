Review of the current `s4-run` checkout found six issues in completed features and four test blind spots below. All six issues were reported previously and remain visible in the current source. I did not edit files or run the suites: the workspace is read-only, and the project’s status command itself could not write its log.

## Product findings

1. **MAJOR — STILL OPEN: A saved generated plan disappears after switching plans.** [PlansScreen.tsx:31](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:31), [PlansScreen.tsx:51](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:51)  
   A user can save their generated plan, choose a curated plan, and then lose the ability to select the generated plan again even though it remains in the database. The screen only displays it while it is active. **Fix:** read and list saved generated plans independently of the active plan, and link each to its saved ID.

2. **MAJOR — STILL OPEN: Reducing the Quick builder’s time can start an over-budget workout.** [quickBuilder.ts:132](/Users/rabah/projects/anygym/src/lib/quickBuilder.ts:132), [BuilderDeck.tsx:84](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderDeck.tsx:84)  
   Select more than 17 minutes of exercises under a 45-minute budget, go back, and choose 15 minutes: the selections remain and Start remains enabled. The workout can exceed the time the user just chose. **Fix:** when retained selections exceed the new budget plus the existing fit allowance, block Start and Search and offer a way to remove selections or choose a longer duration.

3. **MAJOR — STILL OPEN: A vertical edge swipe can activate a control and cannot scroll.** [EdgeSwipe.tsx:71](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71), [EdgeSwipe.module.css:8](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.module.css:8)  
   A fast vertical gesture in the left 20 pixels can be treated as a tap because the code checks horizontal movement but ignores vertical movement; the button under the release point receives a click. The strip also disables native vertical panning. **Fix:** distinguish taps using displacement on both axes, never synthesize a click after a vertical gesture, and allow `pan-y` while retaining horizontal back-swipe recognition.

4. **MAJOR — STILL OPEN: Unvisited Quick exercise demos are unavailable offline after first load.** [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17), [vite.config.ts:185](/Users/rabah/projects/anygym/vite.config.ts:185)  
   Only the active plan’s photos are warmed and exercise photos are excluded from precaching. A user who goes offline and picks an unvisited Quick exercise outside that plan can get an empty demo instead of the form frames. **Fix:** make eligible Quick exercise frames available offline as required, with a bounded download strategy and an explicit completion/retry mechanism.

5. **MINOR — STILL OPEN: Reduced motion disables familiar dismiss gestures.** [Sheet.tsx:173](/Users/rabah/projects/anygym/src/ui/Sheet.tsx:173), [DemoViewer.tsx:67](/Users/rabah/projects/anygym/src/components/exercise/DemoViewer.tsx:67)  
   With Reduce Motion enabled, pulling a sheet grabber or swiping down on a demo no longer dismisses it. Close controls remain available. **Fix:** recognize the same dismissal gestures without translating the content, then close using the existing fade.

6. **MINOR — STILL OPEN: The finish-screen chevron rotates under Reduce Motion.** [Exercises.module.css:37](/Users/rabah/projects/anygym/src/screens/workout/finish/Exercises.module.css:37)  
   Expanding Exercises animates the chevron even when the user requests reduced motion. **Fix:** disable its transform transition under `prefers-reduced-motion: reduce`; retain the final open/closed orientation.

## Test blind spots

7. **MAJOR — STILL OPEN: Expected failures can succeed before testing the claimed behavior.** [codex-tfa-builder-budget-change.spec.ts:9](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:9)  
   `test.fail()` accepts *any* failure. For example, a broken builder that never opens makes this test pass without checking the saved budget. **Test to add:** after fixing finding 2, remove `test.fail()`, assert that the selected exercises exceed 17 minutes, choose 15, assert Start and Search cannot create a session, then resolve the budget and verify the persisted workout.

8. **MAJOR — STILL OPEN: The normal Playwright configuration does not run every UI test on the §13 matrix.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50), [history-7.1.spec.ts:10](/Users/rabah/projects/anygym/tests/history-7.1.spec.ts:10)  
   Android and the 320-pixel project normally run only `@matrix` tests; the History suite explicitly skips non-WebKit browsers. A chart control clipped only on a 360-pixel Android phone could therefore pass. **Test to add:** run the UI suite with `PW_FULL_MATRIX=1`, remove browser-only skips where the behavior is supported, and assert each chart can be reached and operated without horizontal overflow at every configured viewport.

9. **MAJOR — STILL OPEN: The offline demo regression is marked as an expected failure.** [codex-tfa-first-offline-demo.spec.ts:17](/Users/rabah/projects/anygym/tests/codex-tfa-first-offline-demo.spec.ts:17)  
   Missing frames are accepted as the expected result, so the suite stays green while finding 4 persists. **Test to add:** after fixing the download, make this a normal test: on a fresh install wait for the offline download to complete, disconnect, open an unvisited Quick exercise outside the active plan, and assert both images have nonzero `naturalWidth` on the device matrix.

10. **MINOR — Test oracle repeats the implementation’s source.** [coachFacts-3.5f.test.ts:40](/Users/rabah/projects/anygym/src/lib/__tests__/coachFacts-3.5f.test.ts:40)  
    The assertion fills the same fact text used by the app and compares it with the rendered result. If the selected fact incorrectly says two chest exercises use different muscles, both sides agree and this assertion passes. Other targeted pair tests exist, but this broad assertion alone does not establish factual correctness. **Test to add:** construct a real same-primary pair and a different-primary pair from the catalog; assert the resulting user-facing explanation describes each relationship correctly, and assert an unknown primary produces neutral wording.

The reduced-motion gesture and animation findings should also receive matrix tests: enable reduced motion, perform the actual downward gesture, assert dismissal without translation, and inspect the finish chevron for no transform animation. These are code-reading findings; I have not verified them on a physical iPhone.