STATUS: HANDLED by Claude Dec 26 1:17 AM: 1 to 8 and 10 are known (1, 3 product calls FOR G; 2 on the FOR G list; 4 fixed where a rack weight is picked; 5 logged minor; 6, 7, 10 logged for the 7.5 final gate; 8 is the owner's decision 15). 9 is new (Quick duration assertions reuse the estimator they test): logged for the 7.5 gate in reports/codex/open-bugs-1201.md.
I found **five product issues and five test blind spots** in completed features. The product findings were reported earlier and are still present in the source. They are source-traced, not reproduced on a phone.

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.**  
   [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise, so two machines used for the same exercise share an answer even if their starting resistance or loaded sides differ. An unanswered cable exercise can also inherit an old shared cable answer. The displayed and saved load can be wrong.  
   **Fix:** Give each physical machine a stable gym-specific ID, let the user select it, associate its settings and saved loads with that ID, and ask before applying a legacy shared answer. Earlier reports identify this as a product decision for G.

2. **MAJOR — STILL OPEN: Changing a gym’s unit replaces its confirmed dumbbell rack.**  
   [equipment.ts:93](/Users/rabah/projects/anygym/src/db/equipment.ts:93)  
   Switching units replaces an existing rack with the new unit’s preset. The picker can offer weights that the gym does not have.  
   **Fix:** Mark the rack as needing confirmation after a unit change and prevent rack-based selection until the user enters or confirms its range in the new unit. This is recorded as a decision for G.

3. **MAJOR — STILL OPEN: An unvisited Quick exercise can lose its demo offline.**  
   [vite.config.ts:180](/Users/rabah/projects/anygym/vite.config.ts:180), [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym/src/hooks/useWarmPlanPhotos.ts:17)  
   Exercise photos are excluded from the precache, and background warming covers the current plan and its substitutions. A user without signal can select an unvisited Quick exercise outside that set and see no demo.  
   **Fix:** Provide an offline download of eligible Quick demo frames, with readiness and retry feedback. Test an exercise outside the current plan after disconnecting. The download policy awaits G’s decision.

4. **MINOR — STILL OPEN: A saved dumbbell weight can display as a different number.**  
   [setWords.ts:21](/Users/rabah/projects/anygym/src/lib/setWords.ts:21), [format.ts:15](/Users/rabah/projects/anygym/src/lib/load/format.ts:15)  
   A legacy rack can contain a real 3.125 lb dumbbell. The rack picker preserves it, but saved-set and Last time wording can show **3.1 lb**.  
   **Fix:** Use exact-precision formatting for stored dumbbell weights in set, history and record displays; reserve rounded formatting for values known to be approximate.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.**  
   [finishEarned.ts:51](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Past workouts are assigned the gym’s current city when finish facts are calculated. Editing the city can incorrectly produce or suppress a first-visit result.  
   **Fix:** Snapshot the city on the session at workout start or finish, use that snapshot for historical facts, and treat older sessions without one as unknown.

**Test blind spots**

6. **MAJOR — STILL OPEN: The offline test fetches screen chunks before disconnecting.**  
   [ship-7.3.spec.ts:40](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:40), [offline.ts:24](/Users/rabah/projects/anygym/tests/helpers/offline.ts:24)  
   **Counterexample:** A required screen chunk is missing from the service-worker precache, but the helper imports it online before the offline flow; browser caching can mask the omission. I have not established that a required chunk is currently missing.  
   **Test to add:** Install in a fresh browser profile, wait for service-worker control, disconnect without calling `idleScreensLoaded`, reload, open previously unvisited tabs and the logger, then save and verify a set. Check that the required chunks are in the service-worker cache.

7. **MAJOR — STILL OPEN: The fresh-user walkthrough stops after one set.**  
   [01-intake-first-workout.spec.ts:8](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:8)  
   **Counterexample:** The first set saves, but a later set or Finish loses data; the walkthrough still passes. It also does not measure SPEC 13.3’s onboarding time or logging taps.  
   **Test to add:** With an empty database, complete onboarding, start Today’s workout, log three sets, finish and verify all three in History. Measure onboarding duration and the taps needed to log a set when the suggested weight is correct.

8. **MAJOR — STILL OPEN: The default Playwright run omits UI tests on four matrix devices.**  
   [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged settings test passes on iPhone while its action is clipped on Small Android; the default selection does not run it there. SPEC 13.3 calls for every UI test on the matrix.  
   **Test to add:** Run applicable UI specs with `PW_FULL_MATRIX=1` at the required gate and check Playwright’s test listing so an ordinary UI spec missing from a matrix project fails the gate. The narrower default is an owner decision.

9. **MAJOR: Quick duration assertions reuse the estimator under test.**  
   [quick-3.5a.test.ts:59](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:59), [quick-3.5a.test.ts:236](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:236), [quickPlan.ts:267](/Users/rabah/projects/anygym/src/lib/quickPlan.ts:267)  
   **Counterexample:** If the shared estimator understates a workout’s duration, both the displayed concept and these expected values can change together and the assertions remain green. The file has other estimator checks; these assertions alone do not independently verify the displayed estimate.  
   **Test to add:** Construct a small Quick concept with explicitly specified sets, work time and rest, calculate the expected minutes independently from those inputs, and assert the literal result both on the concept and on the rendered Start action.

10. **MINOR — STILL OPEN: Monkey “swipes” use a mouse, and Run is absent.**  
    [monkey.ts:175](/Users/rabah/projects/anygym/tests/helpers/monkey.ts:175), [monkey.spec.ts:28](/Users/rabah/projects/anygym/tests/monkey.spec.ts:28)  
    **Counterexample:** A `touch-action` regression prevents finger scrolling, or a Run overlay traps touches, while the existing monkey cases pass.  
    **Test to add:** Send touch gestures on supported browsers and first prove a known scroll area moves. Add seeded 90-second Run setup and live-run cases with controlled GPS; afterward assert controls respond, navigation works and the error collector is empty.

This was a **targeted read-only review**, not an exhaustive reading of every source file, test or archived report. I did not run Vitest or Playwright because their configured workflows write artifacts, and I did not reproduce these flows on an iPhone. The repository’s status helper also writes a log, so I used its dry-run mode. No files were edited.