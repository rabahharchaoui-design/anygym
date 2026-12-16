# Codex audit audit-screen-intake-20261216 (Dec 16 08:34, read only, from s4-run)

1. **MAJOR — STILL OPEN — [IntakeScreen.tsx:165](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/IntakeScreen.tsx:165)**  
   A redo never sets the starting-answer baseline. The save therefore compares the answers with the older profile copy instead of the answers loaded for this visit. For example, the profile says a home gym has a 5–50 lb dumbbell range, but the active, unused gym was later edited to 5–25 lb and has different equipment. Opening **Focus areas** and continuing hydrates the 5–25 range; the save sees that range as a change and overwrites the active gym’s equipment with the older intake list.  
   **Fix:** Set the baseline to the hydrated redo answers before the funnel can save, including when resuming a redo draft. Add an integration test that changes an unused gym’s equipment and range, edits only focus, and verifies that the gym is unchanged.

2. **MAJOR — STILL OPEN — [intake.ts:117](/Users/rabah/projects/anygym-codex-build2/src/db/intake.ts:117)**  
   Equipment changes made during a redo are silently ignored for any gym with a session. For example, a user who has trained at Home removes dumbbells in the intake and accepts the rebuilt plan. The profile and plan use the new answer, but the active gym still says it has dumbbells. Later gym-based choices can consequently offer equipment the user said is unavailable.  
   **Fix:** Apply explicit equipment edits to the active gym without rewriting past session records, or clearly require the user to update that gym before accepting the plan. Add a test with an existing session that verifies the profile, generated plan, and active gym agree after the edit.

3. **MINOR — STILL OPEN — [DumbbellRangeFields.tsx:32](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/DumbbellRangeFields.tsx:32)**  
   Partially entered dumbbell ranges exist only in component state. If someone types a lightest weight and a heaviest weight, then the app closes before they enter the increment, reopening the draft shows all three fields empty. Only a complete, valid range reaches the saved draft.  
   **Fix:** Persist the three draft text values and the selected entry unit separately from the validated range. Add a reload test for a partially filled range, including a heaviest weight entered in the other unit.

I did not run the tests: the project’s test wrappers write logs, and the request prohibited creating or changing files. The layout review was therefore code-only; I cannot verify clipping at 393×852 or 320 pixels wide without rendering the screens.