# Codex audit audit-screen-today-20261129 (Nov 29 03:17, read only, from s4-run)

1. **MAJOR — STILL OPEN — [startBudget.ts:59](/Users/rabah/projects/anygym-codex-build2/src/screens/today/startBudget.ts:59), [TodayScreen.tsx:192](/Users/rabah/projects/anygym-codex-build2/src/screens/TodayScreen.tsx:192)**  
   A selected time limit can be lost while the workout starts. For example, choose a shortened 20-minute day, then have the database write fail when Start applies the trim. The pending choice is deleted before the write, and the error is swallowed, so the full workout opens without telling the user. Keep the choice until the trim commits, and show an error or allow a retry if it fails. Add a test that forces `setWorkoutTrim` to fail and checks that the choice remains available and the failure is visible.

2. **MINOR — STILL OPEN — [TodayScreen.tsx:157](/Users/rabah/projects/anygym-codex-build2/src/screens/TodayScreen.tsx:157)**  
   Undo does not restore a gym’s previous time preference when it had no saved preference. For example, choose 20 minutes at a new gym and tap Undo: the pending trim is undone, but 20 minutes remains saved as the gym’s preference. Restore `undefined` as well as numeric values; `rememberBudget` needs to support clearing the field. Add a test for Undo when `timeBudgetMin` was originally absent.

3. **MINOR — STILL OPEN — [useCoach.ts:46](/Users/rabah/projects/anygym-codex-build2/src/screens/today/useCoach.ts:46)**  
   The “Worked lately” ages can become stale while Today stays open. For example, a set that was logged 23 hours and 59 minutes ago can remain labeled “Under 24 h” after it crosses 24 hours, until a tracked database change causes another coach read. Refresh the time used by the recovery display periodically or at the next age boundary. Add a fake-clock test that leaves the screen open across a boundary and checks that the label and shading update.

4. **MINOR — STILL OPEN — [CoachCard.tsx:139](/Users/rabah/projects/anygym-codex-build2/src/screens/today/CoachCard.tsx:139)**  
   Rebuilding a week and closing the coach card are separate writes. If the rebuild succeeds but closing the card fails, the user sees “Could not save that” even though the plan has changed, and receives no Undo for the rebuild. Commit both changes together, or roll back the rebuild if closing the card fails. Add a test that forces the second write to fail and checks that the plan and message agree.

I did not run tests or capture new layouts: the repository’s prescribed helpers write logs, and the request prohibited creating files. The layout review was therefore limited to reading the code; I cannot confirm the two requested viewport sizes from a live rendering.