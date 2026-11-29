# Codex audit audit-theme-intake-and-onboarding-20261129 (Nov 29 16:19, read only, from s4-run)

1. **MAJOR — STILL OPEN — [funnel.ts:317](/Users/rabah/projects/anygym-codex-build2/src/lib/intake/funnel.ts:317)**  
   On “Anything to go easy on?”, select **Knees**, then tap **Skip the rest**. The app deletes the knee answer before building and saving the plan, so the restriction is lost.  
   **Fix:** Preserve answers already given on the current and earlier screens; skip only the remaining questions. Add a test that selects Knees, skips the rest, and checks the saved profile and generated plan. **Existing coverage:** [intake-round3-3.3.test.ts:133](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/intake-round3-3.3.test.ts:133) currently expects the knee answer to be deleted.

2. **MAJOR — STILL OPEN — [IntakeScreen.tsx:116](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/IntakeScreen.tsx:116)**  
   Leave a full questionnaire redo on its reveal, then open **Schedule** from Settings. The shared redo draft is accepted as the Schedule draft, so the old reveal opens and saves its old answers to the profile instead of opening the schedule question.  
   **Fix:** Store the originating flow with each redo draft and resume it only for that flow. Add an integration test that leaves a full redo at the reveal, opens Schedule, and checks that the schedule screen opens without overwriting the profile. **Existing coverage:** the intake tests cover ordinary redo and reveal flows, but not switching between redo flows with a draft at the reveal.

3. **MAJOR — STILL OPEN — [intake.ts:115](/Users/rabah/projects/anygym-codex-build2/src/db/intake.ts:115)**  
   After logging a workout at a gym, redo the questions and change its equipment—for example, turn off a cable station that is no longer available. The reveal builds from the new answer, but saving leaves the used gym’s equipment unchanged. The app can then treat the cable station as available at that gym.  
   **Fix:** Apply explicit equipment changes to the active gym while preserving its workout history, or clearly require the user to change equipment in gym settings and build the reveal from the actual saved gym. Add an end-to-end test that logs a workout, removes equipment through the redo, and checks the saved gym and resulting plan. **Existing coverage:** [intake-3.3.test.ts:97](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/intake-3.3.test.ts:97) currently asserts that a used gym keeps its equipment.

This was a read-only source review; I did not run tests, since the project’s test wrappers write files.