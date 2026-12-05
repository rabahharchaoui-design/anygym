# Codex audit audit-theme-plans-and-schedule-20261203 (Dec 03 04:19, read only, from s4-run)

1. **MINOR — STILL OPEN — [finishPlan.ts:20](/Users/rabah/projects/anygym-codex-build2/src/lib/finishPlan.ts:20), [finishPlan.ts:48](/Users/rabah/projects/anygym-codex-build2/src/lib/finishPlan.ts:48), [schedule.ts:57](/Users/rabah/projects/anygym-codex-build2/src/db/schedule.ts:57).** A previously completed day can make a later, unfinished attempt look done for today.

   **Reproduce:** On a fixed three-day plan, fully finish Day 1 but leave the rotation unfinished. On a later scheduled day, use **Change day** to select Day 1 again and finish less than 60% of it. The earlier completion is still in `doneDays`, so the app does not recognize the latest attempt as a day kept up next. Today can say **Done for today** instead of leaving Day 1 ready to continue.

   **Fix and test:** Store whether the latest finished attempt was kept separately from the rotation’s completion marks. Use that fact when deciding whether today is done. Add a test that completes Day 1, selects it again, finishes below 60%, and checks that Day 1 remains available without the **Done for today** message.

   **Existing coverage:** [restday-3.6f.test.ts:73](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/restday-3.6f.test.ts:73) covers an early finish when the day has no earlier completion mark. [schedule.test.ts](/Users/rabah/projects/anygym-codex-build2/src/lib/plan/__tests__/schedule.test.ts) explicitly expects a day with both a completion mark and a partial mark not to be treated as kept; it does not test the later-attempt scenario.

This finding is source-traced; I did not run tests because the audit was read-only.