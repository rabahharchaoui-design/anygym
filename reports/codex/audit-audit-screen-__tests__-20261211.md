# Codex audit audit-screen-__tests__-20261211 (Dec 11 06:38, read only, from s4-run)

1. **MAJOR — STILL OPEN — [CoachCard.tsx:196](/Users/rabah/projects/anygym-codex-build2/src/screens/today/CoachCard.tsx:196)**  
   The plateau action saves the replacement exercise before it closes the coach card. If closing the card fails, the app says “Could not save that,” but the replacement is already saved and there is no Undo toast. Retrying can then record the already-changed exercise as the old value, so Undo no longer restores the original choice. Put the replacement and card closure in one database transaction. Add a test that forces the card write to fail and checks that neither change persists.

2. **MAJOR — STILL OPEN — [CoachCard.tsx:140](/Users/rabah/projects/anygym-codex-build2/src/screens/today/CoachCard.tsx:140)**  
   Rebuilding the week and closing the card are also separate writes. For example, if the week resets to Day 1 but the card write fails, the app reports a save failure and offers no Undo for the reset. Commit both changes in one transaction. Add a failure-injection test that confirms the original plan position and card both remain intact.

3. **MAJOR — STILL OPEN — [CoachCard.tsx:199](/Users/rabah/projects/anygym-codex-build2/src/screens/today/CoachCard.tsx:199)**  
   Undo writes the old exercise choice without checking the current choice. If a newer choice for the same plan slot is saved before Undo runs, Undo overwrites that newer choice. Make Undo compare the current value with the value installed by this action in the same transaction; leave it alone if it has changed. Test that sequence with three distinct choices.

4. **MINOR — STILL OPEN — [Reveal.tsx:93](/Users/rabah/projects/anygym-codex-build2/src/screens/intake/Reveal.tsx:93)**  
   On a redo, the draft is cleared before the selected plan is saved and chosen. If either later write fails and the app closes before retry, the user loses the draft needed to return to that reveal. Clear the draft only after the plan choice succeeds. Add a test that forces the plan save or selection to fail, reloads, and confirms the redo draft remains available.

The audit covered the two flows referenced by the sole test in `src/screens/__tests__/`. I did not run the test suite or visually verify the layouts at 393×852 and 320 wide.

I inadvertently ran the project’s required status command before recognizing that it writes a log; it created a log under `/tmp/anygym-logs/gmini-status/`. I made no intentional changes to project files.