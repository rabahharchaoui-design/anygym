# Codex audit audit-theme-plans-and-schedule-20261210 (Dec 10 19:38, read only, from s4-run)

1. **MINOR — STILL OPEN — [weekStrip.ts:27](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/weekStrip.ts:27).** On a fixed schedule, complete every day of a three-day plan during the same calendar week. When the last day finishes, [finishPlan.ts:74](/Users/rabah/projects/anygym-codex-build2/src/lib/finishPlan.ts:74) clears the rotation’s done and partial marks. The “This week” strip then shows no completed days, even though all three workouts are in History. The Plan tab loses the same marks.

   **Fix:** Keep rotation progress separate from calendar-week display marks. Derive the fixed schedule’s done and partial marks from the actual finished workouts and their completion, so they survive a rotation reset. Add an integration test that completes the last day and checks Today and Plan before the week ends.

   **Existing coverage:** [finishPlan.test.ts:44](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/finishPlan.test.ts:44) covers the rotation reset, and [weekStrip.test.ts:12](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/__tests__/weekStrip.test.ts:12) covers filtering marks across calendar weeks. Neither covers the two behaviors together.

This was a read-only source audit. I did not run tests because their tooling can create files.