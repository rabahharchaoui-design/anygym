# Codex audit audit-theme-plans-and-schedule-20261129 (Nov 29 17:10, read only, from s4-run)

1. **MAJOR — STILL OPEN: Choosing the last day can advance a plan before the other days are done.**  
   [plans.ts:375](/Users/rabah/projects/anygym-codex-build2/src/lib/plans.ts:375)  
   On a fixed schedule, choose Six Week Volume Builder, use **Change day** to pick Day 5, and finish it. The app advances to Week 2 even though Days 1–4 of Week 1 were not completed. The next workouts use Week 2’s targets.  
   **Fix:** Keep track of the remaining days on fixed schedules too. Advance the week only after every day in the pass has been completed or advanced. Add a test that finishes Day 5 first and checks that Days 1–4 remain in Week 1. The existing [planState.test.ts:97](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/planState.test.ts:97) covers this sequence but currently expects the premature advance.

2. **MINOR — STILL OPEN: The “This week” marks disappear after the last workout.**  
   [weekStrip.ts:27](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/weekStrip.ts:27)  
   On a fixed three-day schedule, finish all three plan days in the same calendar week. Finishing the last day clears the pass’s `doneDays`, so Today and Plan no longer show any of those days as done, even though the strip is labelled **This week**.  
   **Fix:** Keep this calendar week’s completion and partial results separately from the current pass, and use them for the fixed-schedule strip. Add a test that completes all three days and checks the marks before the next Monday. Existing [weekStrip.test.ts:13](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/__tests__/weekStrip.test.ts:13) covers filtering marks across calendar weeks, but not a completed pass within one week.

This was a read-only source audit; I did not run the tests or change files.