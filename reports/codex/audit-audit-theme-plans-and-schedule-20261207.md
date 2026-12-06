# Codex audit audit-theme-plans-and-schedule-20261207 (Dec 07 04:21, read only, from s4-run)

1. **MINOR — STILL OPEN — [PlansScreen.tsx:43](/Users/rabah/projects/anygym-codex-build2/src/screens/plans/PlansScreen.tsx:43).** The Plan tab can call a workout “Today” when the fixed schedule needs repair and today is not a selected training day.

   **Reproduce:** Choose a fixed three-day schedule for Monday, Wednesday and Friday. On a Tuesday, switch to the Classic 5 Day Split and open Plan. The saved weekdays no longer match the five-day plan, so [schedule.ts:69](/Users/rabah/projects/anygym-codex-build2/src/db/schedule.ts:69) returns no rest-day decision. The Plan tab treats that as a training day and labels the next workout “Today.”

   **Fix and test:** Treat an invalid fixed schedule as an unknown day, and label the workout “Next” until the weekdays are repaired. Add a Plan-tab test that switches to a plan with a different day count on an unselected weekday and checks that “Today” is absent.

   **Existing coverage:** [weekRows.test.ts:37](/Users/rabah/projects/anygym-codex-build2/src/screens/plans/__tests__/weekRows.test.ts:37) checks the label for known training and rest days. [verify-3.6f.spec.ts:663](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.6f.spec.ts:663) checks the repair prompt on Today; neither covers this Plan-tab label.

This finding is based on source inspection. I did not run tests or change files.