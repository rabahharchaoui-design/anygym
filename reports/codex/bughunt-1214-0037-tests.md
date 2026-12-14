I found six user-facing issues and five test blind spots in the reviewed built features. All except the mocked-map coverage gap have appeared in earlier reports and remain **STILL OPEN** in the current source.

This is a read-only source review at commit `f790b0f3`. I did not run the suites or reproduce the timing cases on an iPhone; the normal test runners write artifacts. The cross-context and update races below are source-traced, so their impact depends on the stated timing.

1. **MAJOR — STILL OPEN: Finish can miss a set submitted in another app context.**  
   [useLogRow.ts:53](/Users/rabah/projects/anygym/src/screens/workout/useLogRow.ts:53), [rowLog.ts:223](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:223), [workoutFinish.ts:113](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:113). A Log tap marks the draft before its journal registration. If another context finishes in that interval, Finish can save without the set, and the delayed Log encounters an ended workout. **Fix:** use the same cross-context session lock for submission admission and Finish; under that lock, verify the session is active and durably register the submitted payload before admitting it. Keep the row visibly pending until registration succeeds.

2. **MAJOR — STILL OPEN: Restoring a backup silently drops an active run.**  
   [backup.ts:39](/Users/rabah/projects/anygym/src/db/backup.ts:39). A backup taken during a run contains that run, but restore filters it out, losing its recorded route on the restored device. **Fix:** restore it as a recoverable paused run, or prevent backup during an active run with a clear instruction to finish first.

3. **MAJOR — STILL OPEN: An interrupted Log returns without an unsaved warning.**  
   [useExerciseRows.ts:54](/Users/rabah/projects/anygym/src/screens/workout/useExerciseRows.ts:54), [setTable.ts:256](/Users/rabah/projects/anygym/src/lib/setTable.ts:256). If the app is killed after journal registration but before the set commits, recovery retains the entered values as an ordinary unchecked row. The user may continue without realizing the earlier Log needs retrying; the set is absent from history. **Fix:** carry the recovered submission status into the row, show “Not saved yet · Try again,” and retry the original submitted payload until it commits.

4. **MAJOR — STILL OPEN: An update can strand an active workout on old app files.**  
   [pwa.ts:35](/Users/rabah/projects/anygym/src/pwa.ts:35), [pwaUpdate.ts:100](/Users/rabah/projects/anygym/src/lib/pwaUpdate.ts:100). If a workout starts between update application and takeover, the new worker can remove old cached files while the page postpones reload. A later lazy-loaded screen, potentially Finish, can fail to load. **Fix:** coordinate workout and run starts with update application so they cannot cross that boundary; if takeover has already occurred, safely reload into the new version with durable activity state restored.

5. **MINOR — STILL OPEN: Shortening Quick’s duration can start an over-budget workout.**  
   [BuilderScreen.tsx:40](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderScreen.tsx:40), [quickBuilder.ts:143](/Users/rabah/projects/anygym/src/lib/quickBuilder.ts:143). Going back from a 45-minute selection and choosing 15 minutes retains the exercises and enables Start even when they exceed the new budget. **Fix:** retain the choices, show the excess, and disable Start until the user removes enough exercises or chooses a longer duration.

6. **MINOR — STILL OPEN: Reconnecting during a voice-pack download can leave it incomplete.**  
   [warmAcrossPageHide.ts:19](/Users/rabah/projects/anygym/src/hooks/warmAcrossPageHide.ts:19). If `online` fires while a request is still pending and that request subsequently fails, the event is ignored and no retry starts until another lifecycle or network event. Later offline cues may use the fallback voice. **Fix:** remember a reconnect during an active save and run one retry after it settles unsuccessfully.

**Test blind spots**

7. **MAJOR — STILL OPEN: Most UI tests do not run across the required device matrix.**  
   [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54), [codex-tfa-builder-search.spec.ts:6](/Users/rabah/projects/anygym/tests/codex-tfa-builder-search.spec.ts:6). The default Android and 320-width projects select only `@matrix` tests, and that tagged builder test overrides the viewport to 393 pixels. A control clipped only at 320 pixels can therefore pass the nominal matrix. **Test to add:** run the full matrix explicitly in CI, remove fixed viewport overrides from matrix tests, and assert each test’s actual viewport matches its project before exercising the flow.

8. **MAJOR — STILL OPEN: Monkey swipes use a mouse, and Run is omitted.**  
   [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28). A `touch-action` regression can block finger scrolling while mouse drags pass; Run start and live Run receive no monkey coverage. **Test to add:** use engine-supported touch gestures, first prove a known scrollable area moves, then run the 90-second test on Run start and live Run across the matrix and assert navigation and controls remain responsive.

9. **MAJOR — STILL OPEN: An expected-failure test can pass before reaching its target.**  
   [codex-tfa-builder-budget-change.spec.ts:10](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:10). If opening the builder fails, `test.fail()` treats that unrelated failure as success, so the budget behavior is never checked. **Test to add:** after fixing finding 5, make this a normal passing test; assert the setup produced an estimate over 17 minutes, select 15 minutes, and verify no active session is created until the budget is resolved.

10. **MINOR: The normal Playwright fixture mocks away the live map integration.**  
    [fixtures.ts:51](/Users/rabah/projects/anygym/tests/fixtures.ts:51). The fixture blocks the real tile host and uses stubbed responses when a test needs a map. A changed tile endpoint, CORS policy, or incompatible live response can break the online map while those tests pass. **Test to add:** provide a separately invoked live integration test that loads Run against the real tile service, waits for the map’s successful load event, and asserts visible tiles and attribution. Keep it separate from the deterministic offline suite.

11. **MINOR — STILL OPEN: A muscle-map assertion permits unsupported regions.**  
    [quick-motion-q6.spec.ts:173](/Users/rabah/projects/anygym/tests/quick-motion-q6.spec.ts:173). When any exercise has unknown muscles, the assertion checks only that known regions are present. A map that lights chest *and an invented leg region* passes. **Test to add:** seed one known-muscle exercise and one unknown-muscle exercise, then compare the complete lit-region set with an independently specified expected set.

The earlier hide/Undo retry finding was addressed in the current [useHide.ts](/Users/rabah/projects/anygym/src/screens/quick/useHide.ts:35); its regression test is now a normal `it`, so I have not repeated the old expected-failure finding.