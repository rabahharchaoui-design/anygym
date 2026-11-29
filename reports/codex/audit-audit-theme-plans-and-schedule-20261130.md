# Codex audit audit-theme-plans-and-schedule-20261130 (Nov 30 01:45, read only, from s4-run)

1. **MINOR — STILL OPEN — This week’s completed days disappear after the last plan day.**  
   [weekStrip.ts:25](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/weekStrip.ts:25) shows only marks still held in the current plan rotation. Finishing its last day clears those marks in [finishPlan.ts:59](/Users/rabah/projects/anygym-codex-build2/src/lib/finishPlan.ts:59).  
   **Reproduce:** Use a fixed three-day schedule and fully finish days 1, 2, and 3 on Monday, Wednesday, and Friday. On Friday, Today and the Plan tab lose the completed marks for that week, even though the workouts are in history.  
   **Fix:** Keep calendar-week completion and partial progress independently of the rotation’s reset, and use those records for the fixed schedule’s “This week” marks. Add a test that finishes all three days in one week and checks the marks through Sunday, then checks that they clear on Monday.  
   **Existing coverage:** [weekStrip-3.6f.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/weekStrip-3.6f.test.ts:37) covers marks across a calendar boundary, but does not finish the last day of the rotation.

I reviewed the relevant source and tests but did not run the test suite. I also mistakenly created `/private/tmp/anygym-spec-matches` while searching the specification, contrary to your read-only instruction. I left it in place rather than deleting another file.