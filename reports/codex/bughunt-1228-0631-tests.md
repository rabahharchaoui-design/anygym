STATUS: HANDLED by Claude Dec 28: nothing new. (1) the draft warning is fixed and merged into s4-run today (2b629efc, ships Dec 28). (2), (3), (4), (5) and the test blind spots are on the open list (reports/codex/open-bugs-1201.md); (7) the full device matrix runs once at the final gate (G, Dec 27).

I found **five product issues and four test blind spots** in completed functionality. All nine were reported previously and remain **STILL OPEN** in the source reviewed.

This was a targeted, read-only review. I did not run the app or test suites, reproduce the scenarios on a phone, or read every file in the large report archive. No files were edited.

1. **MAJOR — STILL OPEN: A draft-storage warning can disappear while later values are at risk.** [drafts.ts](/Users/rabah/projects/anygym/src/lib/drafts.ts:138), [useWorkoutToast.ts](/Users/rabah/projects/anygym/src/screens/workout/useWorkoutToast.ts:11)  
   The first storage failure sets a flag that suppresses subsequent warnings. The toast also expires or clears when the user changes exercise. If a later draft write fails in both storage locations, the entered values may exist only in memory without a warning; an app termination can lose them.  
   **Fix:** Track the durability of current dirty drafts. Keep an actionable warning visible while any draft exists only in memory, retry failed writes, and clear the warning only after a successful durable write or explicit discard.

2. **MAJOR — STILL OPEN: Machine answers can describe the wrong station.** [exerciseLoad.ts](/Users/rabah/projects/anygym/src/screens/workout/exerciseLoad.ts:63), [gyms.ts](/Users/rabah/projects/anygym/src/db/gyms.ts:60)  
   Settings are keyed by exercise rather than physical machine, and an unanswered cable exercise can inherit a shared answer. Two stations used for the same exercise may have different starting resistance or plate arrangements, so the app can calculate and save the wrong load.  
   **Fix:** Give each physical station a stable gym-specific ID; let the user select it and associate its settings and saved loads with that ID. Ask for confirmation before applying a legacy shared cable answer.

3. **MAJOR — STILL OPEN: A large run archive loads every route for History and workout awards.** [runs.ts](/Users/rabah/projects/anygym/src/db/runs.ts:58), [finishEarned.ts](/Users/rabah/projects/anygym/src/db/finishEarned.ts:48)  
   Both reads materialize full run records, including GPS points, when summary facts suffice. A long history can make History and the workout finish screen slow or memory-heavy. The precise impact on a physical iPhone is **not verified**.  
   **Fix:** Maintain lightweight run summaries separately, migrate existing runs additively, carry summaries through backup and restore, and load route points only when needed.

4. **MINOR — STILL OPEN: Undo can overwrite a newer profile photo.** [useYou.ts](/Users/rabah/projects/anygym/src/hooks/useYou.ts:24), [profilePhoto.ts](/Users/rabah/projects/anygym/src/db/profilePhoto.ts:12)  
   Remove a photo, save a new one, then use the earlier removal’s Undo: the unconditional write replaces the new photo with the old one.  
   **Fix:** Restore the removed photo in a transaction only if the row is still absent; otherwise retain the newer photo and tell the user Undo did not replace it.

5. **MINOR — STILL OPEN: Editing a gym’s city changes historical workout facts.** [finishEarned.ts](/Users/rabah/projects/anygym/src/db/finishEarned.ts:51)  
   Historical workouts are assigned the gym’s current city. A later city edit can incorrectly create or suppress a first-visit result on a finish screen.  
   **Fix:** Snapshot the city on the session at start or finish and use that snapshot for historical calculations. Treat older sessions without one as unknown.

6. **MAJOR — STILL OPEN, test blind spot: Real map loading is mocked away.** [fixtures.ts](/Users/rabah/projects/anygym/tests/fixtures.ts:54), [tiles.ts](/Users/rabah/projects/anygym/tests/helpers/tiles.ts:16)  
   **Counterexample:** The tile service changes its CORS headers or response format; the real map is blank while tests pass against synthetic tiles or the offline fallback.  
   **Test to add:** Create a separately invoked, network-enabled WebKit integration test that opens the Run map against the configured service, checks that actual map content renders, and reports failed tile requests. Keep the deterministic offline tests.

7. **MAJOR — STILL OPEN, test blind spot: The default UI run omits untagged tests on part of the required matrix.** [playwright.config.ts](/Users/rabah/projects/anygym/playwright.config.ts:50)  
   **Counterexample:** An untagged workout test passes on iPhones while its primary action is clipped at the 320-pixel floor; that project selects only `@matrix` tests by default. This is a coverage gap, not evidence that the action is currently clipped. The earlier report records a decision to run `PW_FULL_MATRIX=1` at the final gate.  
   **Test to add:** At that gate, run every UI spec with `PW_FULL_MATRIX=1` and add a configuration check that fails if any required project excludes an ordinary UI spec.

8. **MINOR — STILL OPEN, test blind spot: A duration assertion uses production arithmetic as its oracle.** [quick-3.5a.test.ts](/Users/rabah/projects/anygym/src/lib/__tests__/quick-3.5a.test.ts:229)  
   **Counterexample:** If `estimateDayMinutes` undercounts rest for a trimmed plan, both the displayed value and this assertion’s expected value can be wrong together. Other estimator tests provide independent examples; this assertion does not independently verify the card’s duration.  
   **Test to add:** Use fixed trimmed and paired-workout fixtures with hand-calculated set and rest times, then assert the numeric totals and displayed minutes without calling `estimateDayMinutes` to produce the expected values.

9. **MINOR — STILL OPEN, test blind spot: The fresh-user golden journey stops after one set and does not measure the SPEC 13.3 targets.** [01-intake-first-workout.spec.ts](/Users/rabah/projects/anygym/tests/golden/01-intake-first-workout.spec.ts:9)  
   **Counterexample:** A later set or Finish fails, or onboarding exceeds 60 seconds, while this test still passes. Other tests cover portions of the longer flow, but this test does not measure the complete journey.  
   **Test to add:** Run a fresh-install journey through onboarding, three committed sets and Finish; verify all three in History, and record onboarding duration and tap counts, including the suggested-weight logging flow.