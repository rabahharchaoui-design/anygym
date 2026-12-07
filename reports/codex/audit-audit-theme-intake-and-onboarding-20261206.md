# Codex audit audit-theme-intake-and-onboarding-20261206 (Dec 06 20:44, read only, from s4-run)

1. **MAJOR — STILL OPEN — [intake.ts:115](/Users/rabah/projects/anygym-codex-build2/src/db/intake.ts:115).** Redoing intake can build a plan for equipment the active gym does not have. Complete intake with a full gym, log a workout there, then use **Answer the questions again** and change the place to **Home** with no equipment. The reveal builds from those new answers, but saving leaves the used gym’s full-gym equipment unchanged. Workouts subsequently use that gym’s equipment, so the plan and gym can disagree.

   **Fix and test:** When equipment changes during a redo, either update the active gym with the user’s explicit choices or offer to create or select a gym before building the plan. Add an end-to-end test for the sequence above that checks the accepted plan and active gym use the same equipment. **Existing coverage:** [intake-3.3.test.ts:97](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/intake-3.3.test.ts:97) verifies that a used gym keeps its equipment, but does not check the resulting plan against it.

This was a read-only source audit; I did not run tests.