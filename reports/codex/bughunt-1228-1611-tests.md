STATUS: HANDLED by Claude Dec 28: nothing new; every item is on the open list (reports/codex/open-bugs-1201.md) or a question for G in PLAN (deck demos offline: 9; intake redo and the gym's equipment: 13). The full device matrix ran once today for 7.5 and its failures are fixed and merged (baea64eb).

I found **four user-facing issues and five test blind spots** in completed work. Each was reported earlier and remains open in the source I checked. The intake read-error and edge-swipe findings in older reports have since been fixed, so they are excluded.

This was a focused, read-only review of checkout `c915ad30`, not an exhaustive reading of the 1,397-report archive or every test. I did not run the app or tests: their normal workflows write build, log or result files. The findings are source-traced, not reproduced on a physical iPhone.

### Product findings

1. **MAJOR — STILL OPEN: Machine settings can describe the wrong station.** [exerciseLoad.ts:63](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts:60](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Answers are keyed by exercise, not by physical machine, and unanswered cable exercises can inherit a shared answer. Two stations for the same exercise can have different starting resistance or plate arrangements, causing an incorrect displayed and saved load.  
   **Fix:** Give each physical station a stable gym-specific ID; let the user select it and save settings and logged loads against it. Ask before applying a legacy shared cable answer.

2. **MAJOR — STILL OPEN: Redoing intake can leave the plan and gym equipment in disagreement.** [intake.ts:124](/Users/rabah/projects/anygym/src/db/intake.ts:124)  
   After a workout has been logged at a gym, changing the intake answers to a different place and equipment does not update that gym because the update is gated on `!used`. The accepted plan and later exercise choices can therefore use conflicting equipment information.  
   **Fix:** Apply explicitly changed place and equipment answers to the active gym while preserving its history, or require selection or creation of a matching gym before accepting the plan.

3. **MAJOR — STILL OPEN: Some unvisited Quick deck demos can be unavailable offline.** [gymPhotoWarm.ts:6](/Users/rabah/projects/anygym/src/hooks/gymPhotoWarm.ts:6), [vite.config.ts:187](/Users/rabah/projects/anygym/vite.config.ts:187)  
   Extra deck moves are warmed only while a deck is open, and exercise photos are excluded from the precache. A card never shown online can therefore lack its demo in a gym without signal. PLAN records the extra download scope as an open product decision.  
   **Fix:** Include eligible extra deck frames in the offline download, show whether the download is ready, and provide a retry for incomplete downloads.

4. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [YouHeader.tsx:47](/Users/rabah/projects/anygym/src/screens/settings/YouHeader.tsx:47), [useYou.ts:24](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24)  
   If a user removes a photo, chooses a new one, then taps the earlier removal’s Undo, the unconditional write replaces the new photo with the old one.  
   **Fix:** Restore the removed photo in a transaction only if the photo row is still absent. Otherwise preserve the newer photo and say Undo could not replace it.

### Test blind spot audit

5. **MAJOR — STILL OPEN: The offline test loads its target screens before disconnecting.** [ship-7.3.spec.ts:44](/Users/rabah/projects/anygym/tests/ship-7.3.spec.ts:44), [offline.ts:33](/Users/rabah/projects/anygym/tests/helpers/offline.ts:33)  
   **Counterexample:** History is missing from the service-worker precache, but the test passes because `idleScreensLoaded` imports it while online.  
   **Test to add:** In separate fresh contexts, wait for service-worker installation and control, disconnect without importing or visiting the target, then open History, Run, Quick and the logger. Assert each loads and its app-file requests succeed.

6. **MAJOR — STILL OPEN: The new-user walkthrough stops after one set.** [01-intake-first-workout.spec.ts:9](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:9)  
   **Counterexample:** A first-ever workout fails at Finish while this test passes. It also does not measure the SPEC 13.3 onboarding time or the taps needed to log at the suggested weight.  
   **Test to add:** On a fresh install, complete onboarding, start Today’s plan, log three sets using the suggested values, finish, and verify the saved session. Record onboarding elapsed time and count the taps for a set against the SPEC targets.

7. **MAJOR — STILL OPEN: The standard Playwright run excludes untagged tests on four matrix devices.** [playwright.config.ts:50](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout flow passes on the three iPhones while its primary action is clipped on small Android. By default the Android projects and 320-pixel floor run only `@matrix` tests.  
   **Test to add:** At the final release gate, run with `PW_FULL_MATRIX=1` and add a configuration check that enumerates every UI spec against all seven projects. The earlier report records G’s decision to run the full matrix at that gate.

8. **MINOR — STILL OPEN: A duration assertion uses the production estimator as its oracle.** [quick-3.5a.test.ts:229](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:229)  
   **Counterexample:** If the estimator undercounts rest for a trimmed day, both the card and the expected value can be wrong together.  
   **Test to add:** Use fixed trimmed and paired-workout fixtures with independently calculated set and rest times. Assert both the numeric total and displayed minutes without calling the production estimator to construct the expectation.

9. **MINOR — STILL OPEN: A GPS hook test mocks away React’s lifecycle.** [useGeo-retry.test.ts:8](/Users/rabah/projects/anygym/src/hooks/__tests__/useGeo-retry.test.ts:8)  
   **Counterexample:** A GPS watch leaks on unmount, yet the retry tests pass because `useEffect` is replaced with a no-op.  
   **Test to add:** Mount the real hook, simulate `visibilitychange` from visible to hidden and back, and assert the old watch is cleared and a fresh one starts. Unmount and assert the active watch is cleared too.