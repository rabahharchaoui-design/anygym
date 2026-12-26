STATUS: HANDLED by Claude Dec 26 5:14 PM: nothing new. Every item is either fixed on the held branch integ-1226 (crash screen, edge swipe, 3.125 lb wording; Codex reads s4-run, where these wait for G's yes), a Codex job in test (unit rack, city history), or a product call FOR G on PLAN (machine stations, all demos offline, two contexts). Test gaps 8, 9, 10 are covered on integ-1226 by tests-75-gaps (offline unvisited screens, golden 11 full first workout, touch monkey with Run); 11 by its hand-computed Quick numbers; 12 (full device matrix at the release gate) is noted for PLAN 7.5.

I found **seven user-facing issues and five test blind spots** in completed features. All were reported earlier and remain open in the code I inspected. The findings are source-traced; I did not run the app, tests, or fault-injection scenarios on a phone. No files were edited.

1. **MAJOR — STILL OPEN: Crash recovery can discard a memory-only edit.**  
   [AppErrorBoundary.tsx:37](/Users/rabah/projects/anygym/src/components/AppErrorBoundary.tsx:37), [drafts.ts:132](/Users/rabah/projects/anygym/src/lib/drafts.ts:132)  
   If storage writes fail, the app retains a draft in memory. A later render error says “Your workout is saved” and offers Reload, which destroys that remaining copy.  
   **Fix:** Check pending writes before reload. If data remains only in memory, say so and offer retry or a way to copy/export it; reload only once it is durable or the user explicitly discards it.

2. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise rather than physical station. Two machines for the same exercise can have different starting resistance or loaded sides, and an unanswered cable exercise can inherit a shared cable answer. A displayed or saved weight can therefore be wrong.  
   **Fix:** Give each physical station a stable gym-specific ID, let the user select it, and attach settings and logged loads to that ID. Ask for confirmation before applying a legacy shared cable answer. Earlier reports identify this as awaiting a product decision.

3. **MAJOR — STILL OPEN: Changing units replaces a confirmed dumbbell rack.**  
   [equipment.ts:93](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Switching a gym between lb and kg replaces its saved rack with a preset. The picker can offer weights the gym does not have, and switching back after the undo opportunity does not restore the original rack.  
   **Fix:** Preserve confirmed racks with their units, require confirmation of the actual rack in the newly selected unit, and restore the previous confirmed rack when switching back.

4. **MAJOR — STILL OPEN: An unseen Quick exercise can lose its demo offline.**  
   [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:43](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:43)  
   Exercise photos are excluded from the precache, while background warming covers the current plan. An unvisited Quick exercise outside that plan can have no form demo after the phone loses signal.  
   **Fix:** Download eligible Quick demo frames for offline use, expose readiness and retry, and test an unvisited exercise outside the current plan after disconnecting. The download scope was previously flagged for an owner decision.

5. **MAJOR — STILL OPEN: A quick edge scroll can activate a control.**  
   [EdgeSwipe.tsx:71](/Users/rabah/projects/anygym/src/ui/EdgeSwipe.tsx:71)  
   The edge strip treats a short gesture with little horizontal movement as a tap without checking vertical movement. A quick vertical scroll can click the control beneath the finger’s release point.  
   **Fix:** Classify a tap using movement on both axes and pass through only a stationary tap; never synthesize a click after vertical movement.

6. **MINOR — STILL OPEN: A saved dumbbell weight can display as another number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but saved-set wording and Last time cells can show **3.1 lb**.  
   **Fix:** Use the exact rack-precision formatter for stored dumbbell weights in set, history and record displays; round only values identified as approximate.

7. **MINOR — STILL OPEN: Editing a gym’s city changes historical facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city. Changing that city can incorrectly produce or suppress a first-visit result on a later Finish screen.  
   **Fix:** Snapshot the city on the session at start or finish and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

### Test blind spots

8. **MAJOR — STILL OPEN: The offline test warms the screens it claims to test.**  
   [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24)  
   The helper imports screen chunks while online before the test disconnects. **Counterexample:** History is missing from the service-worker precache but the test passes because its helper fetched History first.  
   **Test to add:** In separate fresh contexts, wait for service-worker installation and control, disconnect without importing or visiting the target, then open History, Run, Quick and the logger and assert each loads.

9. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.**  
   [01-intake-first-workout.spec.ts:61](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:61)  
   **Counterexample:** A first-ever plan workout fails on Finish while the existing first-set journey passes.  
   **Test to add:** From a fresh install, complete onboarding, start Today’s plan, log three sets, finish and verify the saved session. Measure onboarding time and logging taps against SPEC 13.3.

10. **MAJOR — STILL OPEN: The monkey test omits Run and uses mouse drags for swipes.**  
    [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28), [monkey.ts:183](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:183)  
    **Counterexample:** A touch-only pointer-cancellation bug on the live Run screen passes this suite.  
    **Test to add:** Run 90-second tests on Run start and live Run with geolocation fixtures and browser-level touch input where available. Assert no console errors or stuck controls and that the run remains recoverable; supplement with a real-device WebKit touch pass.

11. **MINOR — STILL OPEN: A duration assertion uses the production estimator as its oracle.**  
    [quick-3.5a.test.ts:236](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:236)  
    **Counterexample:** If the estimator systematically undercounts rest, both the generated minutes and the expected value can be wrong in the same way and the assertion passes.  
    **Test to add:** Use fixed trimmed, multi-exercise and paired-workout fixtures with independently calculated set and rest times. Assert both the numeric total and displayed minutes without calling the estimator to construct expected values.

12. **MINOR — STILL OPEN: The default Playwright run omits much of the device matrix.**  
    [playwright.config.ts:55](/Users/rabah/projects/anygym/playwright.config.ts:55)  
    Android projects and the 320 px floor run only tests tagged `@matrix` unless `PW_FULL_MATRIX=1` is set. **Counterexample:** An untagged workout test passes on iPhones while its primary action is clipped on a small Android screen.  
    **Test to add:** Run the full suite with `PW_FULL_MATRIX=1` at the release gate and retain per-device results. Add a configuration check that fails the gate if any spec is excluded from a required device. This is a coverage gap, not evidence by itself of a current layout defect.