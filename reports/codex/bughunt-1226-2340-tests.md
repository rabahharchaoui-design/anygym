STATUS: HANDLED by Claude Dec 27 2:14 AM: nothing new. Items 1, 4, 6 are fixed and 7 to 10 are covered by new tests on the held branch integ-1226 (second full suite clean Dec 27 2:07 AM; Codex reads s4-run); 2 is Codex job OBunitrack; 3 and 5 are product calls FOR G; 11 is noted on PLAN 7.5.

I found **six user-facing issues and five test blind spots** in completed work. All were reported earlier and are **STILL OPEN in the reviewed checkout** (`89d1ab1f`). Some have fixes reported on the separate `integ-1226` branch; those fixes are not in this checkout.

The findings are source-traced, not reproduced on an iPhone. I reviewed the relevant prior reports and searched the archive for these issues, but did not read every historical report or every test. I did not run the app or test suites; the environment is read-only. No files were edited.

1. **MAJOR — STILL OPEN: Crash recovery can discard a memory-only edit.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37)  
   When storage writes fail, a draft can remain in memory. A subsequent render error says “Your workout is saved” and Reload destroys that remaining copy.  
   **Fix:** Check pending and memory-only changes before reloading. If any lack a durable copy, explain that they are unsaved and offer retry or a way to copy their values; reload only after they are durable or the user explicitly discards them.

2. **MAJOR — STILL OPEN: Changing units replaces a confirmed dumbbell rack.**  
   [equipment.ts:93](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Switching a gym between lb and kg replaces its saved rack with a preset. The picker can offer weights the gym does not have; switching back after the undo opportunity does not restore the original rack.  
   **Fix:** Preserve each confirmed rack with its unit. Require confirmation of the rack in the newly selected unit before offering its weights, and restore the previously confirmed rack when switching back.

3. **MAJOR — STILL OPEN: Machine answers can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise, not physical station. Two machines for the same exercise can have different starting resistance or loaded sides; a cable station can also inherit a shared answer without confirmation. The displayed or saved weight can consequently be wrong. The earlier report says this needs a product decision.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

4. **MAJOR — STILL OPEN: A quick edge scroll can activate a control.**  
   [EdgeSwipe.tsx:71](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71)  
   The strip classifies a short gesture as a tap using horizontal movement alone. A quick vertical scroll beginning at the left edge can therefore trigger the control under the release point.  
   **Fix:** Classify a tap using movement on both axes, and pass through only a stationary tap. Never synthesize a click after vertical movement; verify with a real touch gesture over an actionable control.

5. **MAJOR — STILL OPEN: An unseen Quick exercise can lack its demo offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, while background warming covers the current plan. An unvisited Quick exercise outside that plan can have no form demo after the phone loses signal. The download scope was previously flagged for an owner decision.  
   **Fix:** Download eligible Quick demo frames for offline use, expose readiness and retry, and test an unvisited exercise outside the plan after disconnecting.

6. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:17](/Users/rabah/projects/anygym/src/lib/setWords.ts:17), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves that value, but saved-set wording can show **3.1 lb**.  
   **Fix:** Use exact rack-precision formatting for stored dumbbell weights in set, history and record displays. Round only values identified as approximate.

**Test blind spots**

7. **MAJOR — STILL OPEN: The offline test fetches the target screens before disconnecting.**  
   [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24)  
   **Counterexample:** History is missing from the service-worker precache, but the test passes because its helper imports History while online.  
   **Test to add:** In separate fresh contexts, wait for service-worker installation and control, disconnect without importing or visiting the target, then open History, Run, Quick and the logger and assert each loads.

8. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.**  
   [01-intake-first-workout.spec.ts:61](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:61)  
   **Counterexample:** A first-ever plan workout fails on Finish while this first-set journey passes. It also does not measure the SPEC 13.3 timing and tap targets.  
   **Test to add:** Start from a fresh install, complete onboarding, start Today’s plan, log three sets, finish and verify the saved session. Measure onboarding time and the taps needed to log a set with the suggested weight.

9. **MAJOR — STILL OPEN: The monkey test omits Run and uses mouse drags for swipes.**  
   [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28), [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183)  
   **Counterexample:** A touch-only pointer-cancellation bug on live Run passes this suite.  
   **Test to add:** Run 90-second tests on Run start and live Run with geolocation fixtures and browser-level touch input where available. Assert no console errors or stuck controls and that the run remains recoverable; supplement with a real-device WebKit touch pass.

10. **MINOR — STILL OPEN: A Quick duration assertion uses the production estimator as its oracle.**  
    [quick-3.5a.test.ts:236](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:236)  
    **Counterexample:** If the estimator undercounts rest for a trimmed plan, both the card and this expected value can be wrong together. Other estimator tests have independently calculated examples, but this assertion does not independently verify the trimmed card.  
    **Test to add:** Build fixed trimmed and paired-workout fixtures with independently calculated set and rest times. Assert the card’s numeric total and displayed minutes without calling the estimator to construct the expected values.

11. **MINOR — STILL OPEN: The default Playwright run omits much of the required device matrix.**  
    [playwright.config.ts:52](/Users/rabah/projects/anygym/playwright.config.ts:52)  
    Android projects and the 320 px floor run only `@matrix` tests unless `PW_FULL_MATRIX=1` is set. **Counterexample:** An untagged workout test passes on iPhones while its primary action is clipped on a small Android screen. This is a coverage gap, not evidence of a current clipping defect.  
    **Test to add:** Run the full suite with `PW_FULL_MATRIX=1` at the release gate, retain per-device results, and add a gate check that fails if a required UI spec is excluded from a required device.