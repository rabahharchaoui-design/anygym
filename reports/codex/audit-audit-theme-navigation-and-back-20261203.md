# Codex audit audit-theme-navigation-and-back-20261203 (Dec 03 15:23, read only, from s4-run)

1. **MINOR — STILL OPEN — [IntakeScreen.tsx:176](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/IntakeScreen.tsx:176).** Intake questions change only in React state; they do not create history entries or handle browser Back. After completing intake, open **You → Focus areas**, tap Continue to reach the plan reveal, then press Android or browser Back. It leaves the intake flow instead of returning to Focus areas, unlike the on-screen Back button.

   **Fix and test:** Give intake steps history entries, or handle Back within the funnel so it runs the same action as the on-screen button. Add a test for browser Back from the reveal to the question, then from the question to You.

   **Existing coverage:** [verify-3.6f.spec.ts:206](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.6f.spec.ts:206) checks the on-screen Back buttons, not browser or Android Back.

This finding is based on source review; I did not run tests or reproduce it on a device. No files were changed.