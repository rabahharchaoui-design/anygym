The highest-impact issues I confirmed by reading the current source are a saved plan becoming inaccessible, the Quick builder accepting an over-budget workout, and an edge swipe triggering an unintended control. All three were reported earlier and are **still open**.

This was a read-only, source-based review. I did not run the suites or reproduce the issues on a physical iPhone: the workspace is read-only, and the project’s test and status commands write logs or artifacts. The findings below are limited to the paths inspected; they are not a certification of every completed feature.

### Product findings

1. **MAJOR — STILL OPEN — Saved generated plan disappears from the plan list.** [PlansScreen.tsx:31](/Users/rabah/projects/anygym/src/screens/plans/PlansScreen.tsx:31)  
   A user who saves a generated plan and switches to a curated plan cannot select the generated plan again from this screen, although it remains saved. `mine` is derived only from the active ID. **Fix:** read saved generated plans independently of the active plan, list them with links to their saved IDs, and mark only the active one as active.

2. **MAJOR — STILL OPEN — Shortening a Quick workout can start an over-budget selection.** [BuilderScreen.tsx:42](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderScreen.tsx:42), [BuilderDeck.tsx:84](/Users/rabah/projects/anygym/src/screens/quick/builder/BuilderDeck.tsx:84)  
   Add more than 17 minutes of exercises under 45 minutes, go Back, then choose 15 minutes. The selections remain and Start can save them despite the shorter budget. **Fix:** recalculate fit when the budget changes; block Start and Search while the retained selection exceeds the permitted allowance, and let the user remove choices or choose more time.

3. **MAJOR — STILL OPEN — A vertical edge swipe can press a control.** [EdgeSwipe.tsx:71](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71), [EdgeSwipe.module.css:8](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.module.css:8)  
   A quick vertical gesture in the left 20 pixels can be treated as a tap because the tap check considers horizontal movement but not vertical movement. It can click the control under the release point; the strip also prevents vertical panning. **Fix:** classify taps using movement on both axes, never synthesize a click after a vertical gesture, and allow vertical panning while retaining horizontal back-swipe recognition.

4. **MINOR — STILL OPEN — Undo can replace a newer profile photo with an old one.** [useYou.ts:24](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24), [YouHeader.tsx:45](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:45)  
   Remove photo A, choose photo B while the Undo toast is still present, then tap Undo: the unconditional save restores A over B. **Fix:** restore the removed photo only if the photo slot is still empty, with the check and write in one database transaction; tell the user if a newer photo prevented restoration.

5. **MINOR — STILL OPEN — Exercise photos can remain unavailable after connectivity returns.** [usePhotos.ts:21](/Users/rabah/projects/anygym/src/hooks/usePhotos.ts:21), [usePhotos.ts:66](/Users/rabah/projects/anygym/src/hooks/usePhotos.ts:66)  
   If a photo request fails while Wi-Fi remains connected but has no internet, the demo is marked unreachable. If internet returns without an `online` event, reopening the demo still shows its offline state until reload. **Fix:** retry unreachable demos on foregrounding or with a bounded retry, and clear the unreachable mark after a successful load.

6. **MINOR — STILL OPEN — Run map can stay offline after its service recovers.** [RunMapGl.tsx:132](/Users/rabah/projects/anygym/src/screens/run/RunMapGl.tsx:132)  
   A failed map-level request latches “Map offline.” If connectivity returns without an `online` event, the map does not retry while that screen remains mounted. **Fix:** provide a bounded retry or retry on foregrounding, and clear the offline state when the map successfully recovers.

### Test blind spots

7. **MAJOR — STILL OPEN — An expected failure can pass before it reaches the bug.** [codex-tfa-builder-budget-change.spec.ts:9](/Users/rabah/projects/anygym/tests/codex-tfa-builder-budget-change.spec.ts:9)  
   **Counterexample:** if the builder stops opening, `test.fail()` accepts that setup failure, so the test gives a green result without checking the budget. **Test to add:** after fixing finding 2, remove `test.fail()`. Assert the selected estimate exceeds 17 minutes, choose 15 minutes, verify Start and Search cannot create a session, resolve the excess, and verify the saved workout.

8. **MAJOR — STILL OPEN — The default UI run omits most tests on Android and the 320-pixel floor.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50), [history-7.1.spec.ts:14](/Users/rabah/projects/anygym/tests/history-7.1.spec.ts:14)  
   **Counterexample:** a History chart control clipped only on a 360-pixel Android phone can pass: the default configuration selects only `@matrix` tests for Android, and the History suite explicitly skips non-WebKit browsers. **Test to add:** run the full UI suite with `PW_FULL_MATRIX=1`, remove unsupported browser skips where the feature should work, and check that each chart is reachable and operable without horizontal overflow on every configured viewport.

9. **MAJOR — The update test mocks away the service-worker lifecycle.** [codex-week-update-ready.spec.ts:4](/Users/rabah/projects/anygym/tests/codex-week-update-ready.spec.ts:4)  
   **Counterexample:** a real worker takes control and reloads during a workout, while this test still passes because its fake `postMessage` merely sets a flag and never changes the controller. **Test to add:** serve two actual worker versions, start a workout, install the second version, and assert the page does not reload or lose the workout before it ends; then apply the update and verify the persisted workout after reload.

10. **MINOR — STILL OPEN — A Vitest assertion repeats the source it is meant to check.** [coachFacts-3.5f.test.ts:40](/Users/rabah/projects/anygym/src/lib/__tests__/coachFacts-3.5f.test.ts:40)  
    **Counterexample:** an incorrectly selected fact says two chest exercises use different muscles; the assertion fills the same selected fact as the app, so both sides agree. Other targeted tests exist, but this broad assertion does not establish factual correctness. **Test to add:** use real catalog exercises with the same primary muscle and with different primary muscles; assert independently specified user-facing explanations for each, plus neutral wording when the primary muscle is unknown.

11. **MINOR — The named golden run journey remains a placeholder.** [09-run-start-pause-finish.spec.ts:7](/Users/rabah/projects/anygym/tests/golden/09-run-start-pause-finish.spec.ts:7)  
    **Counterexample:** finishing a run stops adding it to History, yet this golden test remains skipped. Other run tests exist, so this is a gap in the named end-to-end journey, not proof that the whole flow lacks coverage. **Test to add:** replace the placeholder with a normal test that starts a run, feeds a known stepped GPS route, pauses and resumes, finishes, and verifies the saved run and its distance in History.

12. **MINOR — Wake-lock tests cannot establish real device behavior.** [helpers/run.ts:74](/Users/rabah/projects/anygym/tests/helpers/run.ts:74), [verify-4.3.spec.ts:49](/Users/rabah/projects/anygym/tests/verify-4.3.spec.ts:49)  
    **Counterexample:** iOS releases a wake lock when the app is backgrounded and the app fails to reacquire it; the stub always resolves and does not emit a release event. **Test to add:** use a controllable wake-lock fake that emits `release`, simulate visibility loss and return, and assert reacquisition while the run is active. Separately verify screen wake and GPS behavior on a physical iPhone, since the fake cannot prove either.