STATUS: HANDLED by Claude Dec 29: nothing new; every item is a repeat on the open list (reports/codex/open-bugs-1201.md) or already fixed (the unit change keeps the dumbbell rack, live Dec 28).

The review found six previously reported product issues that remain visible in the current source, plus four test blind spots. The product findings are source-traced; I did not reproduce them on a device. One possible data-loss case is explicitly uncertain.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong physical station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings identify an exercise rather than a physical machine. Two leg presses at one gym can therefore share a starting resistance or side count even when they differ; an unanswered cable exercise can also inherit a shared cable answer. The displayed and saved load can be wrong.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, and associate its settings and saved loads with that ID. Ask before applying a legacy shared answer. The earlier report records this product change as awaiting G’s decision.

2. **MAJOR — STILL OPEN: Changing a gym’s unit replaces its confirmed dumbbell rack.** [equipment.ts:93](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Switching an edited full gym from lb to kg replaces its rack range with the kg preset. The picker can offer weights the gym does not actually have.  
   **Fix:** Mark the rack as needing confirmation after a unit change and prevent rack-based selection until the user enters or confirms the range in the new unit. This is already recorded as a decision for G.

3. **MAJOR — STILL OPEN: An unseen Quick exercise’s demo can be unavailable offline.** [vite.config.ts:172](/Users/rabah/projects/anygym/vite.config.ts:172), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Demo photos are excluded from the precache, and background warming covers the current plan and its substitutions. In a gym without signal, an unvisited Quick exercise outside that set can lack its form demo.  
   **Fix:** Provide an offline download for eligible demos, including Quick exercises, with readiness and retry feedback. Test an unvisited exercise outside the plan after disconnecting.

4. **MAJOR — STILL OPEN, uncertain: Finish may accept a conflicting submission as already saved.** [rowLog.ts:85](/Users/rabah/projects/anygym/src/screens/workout/rowLog.ts:85), [workoutFinish.ts:122](/Users/rabah/projects/anygym/src/db/workoutFinish.ts:122)  
   Two app contexts can submit different values under the same draft ID. Recovery and Finish can treat the ID as committed without comparing the journaled payload. If the differing values survive only in the journal, Finish could omit them. I could not establish from source alone that this journal-only state is reachable in normal use.  
   **Fix:** Compare each journaled payload with committed evidence using the existing fingerprint and lineage rules. Keep a mismatch as an unresolved submission and require the user to save or explicitly discard it. First add a fault-injection test that establishes whether the conflicting journal-only state is reachable.

5. **MINOR — STILL OPEN: A saved dumbbell weight can be displayed as a different number.** [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [setWords.ts:96](/Users/rabah/projects/anygym/src/lib/setWords.ts:96)  
   A legacy rack can contain a real **3.125 lb** dumbbell. The rack formatter preserves it, but saved-set wording and last-time cells can show **3.1 lb**.  
   **Fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; round only values identified as approximate.

6. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.** [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workout facts use the gym’s current city. Changing it can make earlier workouts appear to have occurred in the new city and incorrectly produce or suppress a first-visit result.  
   **Fix:** Snapshot the city on the session when the workout starts or finishes, and use that snapshot for historical facts. Treat older sessions without a snapshot as unknown.

**Test blind spots**

7. **MAJOR — STILL OPEN: The offline test imports screens before disconnecting.** [ship-7.3.spec.ts:40](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:40), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24)  
   **Counterexample:** A required screen chunk is absent from the service-worker precache, but the helper fetches it online before the offline flow, potentially masking the omission through browser caching. I have not established that a chunk is missing.  
   **Test to add:** Install on a fresh browser profile, verify the required chunk URLs are in the service-worker precache, disconnect without calling the import helper, reload, open previously unvisited tabs and the logger, then save and verify a set.

8. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.** [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8)  
   **Counterexample:** The first set saves, but a later set or Finish loses data; this walkthrough still passes. It also does not measure SPEC 13.3’s onboarding time or logging taps.  
   **Test to add:** Start with an empty database, complete onboarding, start Today’s workout, log three sets and finish. Verify all three in History; measure onboarding duration and the taps needed to log a set when its suggested weight is correct.

9. **MAJOR — STILL OPEN: The default matrix omits many UI tests on four devices.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   Android projects and the 320-wide project run only `@matrix` tests unless `PW_FULL_MATRIX` is set. **Counterexample:** An untagged settings test passes on iPhone while its primary action is clipped on Small Android.  
   **Test to add:** Run every applicable UI spec on all seven projects at the SPEC 13.3 gate, and add a test-listing check that fails when an ordinary UI spec is absent from a matrix project. The earlier report records the narrower default as an owner decision.

10. **MINOR — STILL OPEN: Monkey “swipes” use a mouse, and Run is absent.** [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
    **Counterexample:** A `touch-action` regression prevents finger scrolling, or a Run overlay traps touches, while the existing monkey cases pass.  
    **Test to add:** Send touch gestures on supported browsers and first prove a known scroll area moves. Add seeded 90-second Run setup and live-run cases with controlled GPS; afterward assert controls and navigation respond and the error collector is empty.

The earlier report’s proposed independent run-gap persistence test is now present in [runEngine-finish-gap-tf1.test.ts:24](/Users/rabah/projects/anygym/src/hooks/__tests__/runEngine-finish-gap-tf1.test.ts:24), so I have not repeated it as an open gap.

This was a **targeted read-only review**, not an exhaustive reading of every source file, test, or report in the large archive. I did not run Vitest or Playwright because their configured workflows write artifacts in this read-only environment. The required status command attempted to write a log and was denied; no files were edited.