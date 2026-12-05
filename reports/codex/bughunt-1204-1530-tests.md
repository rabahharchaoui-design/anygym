The highest-risk confirmed issues are a failed run-recovery read that permits a new run and an exercise recommendation path that treats failed safety-preference reads as empty preferences. Both were reported earlier and are **STILL OPEN** in the current code.

This was a targeted, read-only review of completed features, relevant prior reports, source, Vitest and Playwright tests; it was not an exhaustive read of every source file or historical report. I did not run the suites because their normal workflows write build and test artifacts. Findings below are based on code and test inspection.

## Application findings

1. **MAJOR — STILL OPEN: A failed run recovery read allows a new run.**  
   [runEngine.ts:256](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:256) treats a storage error as though no run exists, then [allows Start](/Users/rabah/projects/anygym/src/hooks/runEngine.ts:284). A user can start another run while an unfinished one could not be recovered, putting its recovery state at risk.  
   **Exact fix:** Represent read failure separately from an empty result, show Retry, and block Start until recovery succeeds. Key snapshots by run ID and enforce the single-active-run rule transactionally.

2. **MAJOR — STILL OPEN: Up next can ignore the user’s restrictions after a read error.**  
   [UpNext.tsx:32](/Users/rabah/projects/anygym/src/screens/workout/UpNext.tsx:32) checks `ready` but not `error`; failed profile or training reads become empty preferences or history. For example, a saved “go easy on knees” restriction may be omitted from a recommendation.  
   **Exact fix:** Withhold recommendations when either read has an error, show a useful error and Retry action, and generate ideas only after both reads succeed.

3. **MAJOR — STILL OPEN: A failed time-budget save starts the unshortened workout.**  
   [startBudget.ts:59](/Users/rabah/projects/anygym/src/screens/today/startBudget.ts:59) clears the selection before saving the trim; [startPreview.ts:26](/Users/rabah/projects/anygym/src/screens/today/startPreview.ts:26) suppresses the error. Someone who picked a short workout can instead get the full day without being told.  
   **Exact fix:** Consume the selection only after the trim commits, propagate the error, and offer Retry or an explicit choice to start as planned.

4. **MAJOR — STILL OPEN: A delayed set save can replace the current exercise’s rest timer.**  
   [useAfterSet.ts:40](/Users/rabah/projects/anygym/src/screens/workout/useAfterSet.ts:40) saves and displays the timer when each write completes, regardless of submission order. If exercise A’s write lands after B’s, A’s timer and completion message can replace B’s.  
   **Exact fix:** Assign a monotonic submission token when the user checks a set; update and persist rest and completion UI only if the callback still belongs to the latest applicable submission.

5. **MAJOR — STILL OPEN: Auto-paused time can distort run records.**  
   [efforts.ts:29](/Users/rabah/projects/anygym/src/lib/run/efforts.ts:29) derives effort time from GPS timestamps without excluding auto-paused time. A stop during a 5 km effort can make the recorded effort and ghost comparison slower than the moving effort.  
   **Exact fix:** Persist sufficient pause boundaries or moving-time samples and calculate efforts from those; where timing cannot be established, withhold the record or comparison rather than inventing one.

6. **MAJOR — STILL OPEN, device confirmation needed: VoiceOver may be unable to end or unlock a run.**  
   [HoldButton.tsx:30](/Users/rabah/projects/anygym/src/screens/run/HoldButton.tsx:30) has pointer and keyboard hold handlers but no click activation path. A VoiceOver activation may therefore do nothing; Unlock is the only control on the locked screen.  
   **Exact fix:** Add an accessible activation path that offers End or Unlock with Cancel while retaining the hold gesture. Verify both with VoiceOver on an iPhone.

## Test blind spot audit

7. **MAJOR — STILL OPEN: Expected failures leave known defects green.**  
   [codex-tfa-up-next-read-errors.test.ts:29](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts:29) and [codex-tfa-delayed-set-ui.test.ts:36](/Users/rabah/projects/anygym/src/screens/workout/__tests__/codex-tfa-delayed-set-ui.test.ts:36) use `it.fails`. A failed profile read can produce unrestricted suggestions, or an earlier set can overwrite the latest timer, while the suite reports success.  
   **Exact test:** After the fixes, remove `it.fails`. Reject the profile read with a saved knee restriction and assert no suggestion appears until retry succeeds; resolve B’s set write before A’s and assert B’s timer remains both visible and saved.

8. **MAJOR — STILL OPEN: Run termination coverage can be satisfied by a graceful save.**  
   [runEngine-reload-4.4d.test.ts:29](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-reload-4.4d.test.ts:29) dispatches `pagehide`; that can save data immediately before restoration. The SPEC 13 case of an app killed mid-run without a lifecycle event can fail while this test passes.  
   **Exact test:** Start a run in a persistent browser profile with deterministic GPS, wait for a confirmed periodic save, kill the browser process without `pagehide`, then relaunch offline. Assert the saved route returns paused and resuming records a gap without adding time away. Check termination on a physical iPhone too.

9. **MAJOR — STILL OPEN: The default suite omits most UI tests on Android and the 320-pixel floor.**  
   [playwright.config.ts:54](/Users/rabah/projects/anygym/playwright.config.ts:54) runs only `@matrix` tests on those projects unless `PW_FULL_MATRIX` is set. An untagged recovery flow can have a clipped action at 320 pixels while the default suite passes.  
   **Exact test:** Run the acceptance suite with `PW_FULL_MATRIX=1` in CI, and add a discovery check that compares applicable test IDs across all seven projects with explicit, reviewed skips.

10. **MAJOR — STILL OPEN: The monkey test omits Run and uses mouse drags for swipes.**  
    [monkey.spec.ts:25](/Users/rabah/projects/anygym/tests/monkey.spec.ts:25) has no Run case, and [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183) sends mouse events. A broken touch swipe between live-run pages can therefore go undetected.  
    **Exact test:** Add seeded 90-second Run setup and live-run cases on the device matrix, send touch start/move/end through a supported driver, and assert a swipe changes page or scroll position and the run remains controllable without errors or a stuck state.

11. **MINOR — STILL OPEN: A completeness assertion uses the production function as its oracle.**  
    [muscles-2.2c.spec.ts:13](/Users/rabah/projects/anygym/tests/muscles-2.2c.spec.ts:13) calls `exercisesForRegion` to construct the expected UI list. If that function excludes a valid primary quad exercise, both the UI and expected list omit it.  
    **Exact test:** Supply an independently specified catalog fixture containing primary, secondary, joined-label and unrelated muscles; assert the exact expected exercise IDs and ordering without calling `exercisesForRegion` to build the expectation.