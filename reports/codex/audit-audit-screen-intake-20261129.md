# Codex audit audit-screen-intake-20261129 (Nov 29 02:45, read only, from s4-run)

1. **MAJOR — STILL OPEN — [src/lib/intake/funnel.ts:317](/Users/rabah/projects/anygym-codex-build2/src/lib/intake/funnel.ts:317)**  
   On “Anything to go easy on?”, a person can select **Knees** and then tap **Skip the rest**. The reducer deletes the knee answer along with the later personal answers. The reveal then saves and builds a plan without that restriction.  
   **Fix:** Keep answers already selected on the current screen when skipping the remaining questions. Add a test that selects Knees, skips the rest, and checks both the saved profile and generated plan. The existing reducer test currently expects the knee answer to be deleted.

2. **MAJOR — STILL OPEN — [src/screens/intake/IntakeScreen.tsx:116](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/IntakeScreen.tsx:116)**  
   All redo flows share one draft, and any draft at `reveal` is accepted as belonging to either the Schedule or Focus areas shortcut. For example, leave a full redo open at its reveal, then open **Schedule** from Settings: the app can open the old reveal instead of the schedule question. The reveal immediately saves those old draft answers to the profile.  
   **Fix:** Store the originating flow with each redo draft and resume it only for that same flow; otherwise start the requested shortcut from current saved answers. Add an integration test that leaves a full redo at reveal, opens Schedule, and verifies that the schedule question opens and the old draft does not overwrite the profile.

I did not run the tests or visually verify the 393×852 and 320-wide layouts: the repository’s prescribed test wrappers write logs, and the request prohibited creating or changing files. The findings above are from reading the code and existing tests.