# Codex audit audit-theme-plans-and-schedule-20261205 (Dec 05 04:21, read only, from s4-run)

1. **MINOR — STILL OPEN — [WeekScheduleSheet.tsx:23](/Users/rabah/projects/anygym-codex-build2/src/screens/today/WeekScheduleSheet.tsx:23).** The automatically opened weekly picker can carry last week’s choices into the new week.

   **Reproduce:** Choose a week-to-week schedule, pick Monday and Wednesday, and save. Leave Today open or background the app until the following Monday. When the new week’s picker opens automatically, Monday and Wednesday are still selected, and Save is enabled, even though no days have been picked for the new week.

   **Fix and test:** Clear the picker’s local `days` and error state when it automatically opens for a new week. Add a test that keeps Today mounted across a week boundary and checks that no days are selected and Save is disabled.

   **Existing coverage:** [verify-3.6f.spec.ts:235](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.6f.spec.ts:235) checks the initial automatic prompt and reopening saved choices, but reloads the page and does not cover a mounted picker across a week boundary.

This finding is source-traced. I did not run tests or change files.