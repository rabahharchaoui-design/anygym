# Codex audit audit-theme-empty-and-error-states-20261130b (Nov 30 22:20, read only, from s4-run)

1. **MINOR — STILL OPEN — [GymSheet.tsx:66](/Users/rabah/projects/anygym-codex-build2/src/components/gym/GymSheet.tsx:66).** If the gym list read fails, the gym switcher treats it as an empty list. For example, with two saved gyms, make `db.gyms.toArray()` reject and open the gym chip during a workout: neither gym appears, there is no error or Retry, and the user cannot switch to the saved gym.

   **Fix:** When there is no last good list, show a load error with a Retry button wired to `gyms.retry`; keep last good data visible if a later read fails. Add a test that rejects the initial read, checks the error and Retry, then allows the read and switches to the saved gym. Existing [verify-3.9.spec.ts:125](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:125) covers successful switching, including during a workout, but not a failed list read.

This was a read-only source review; I did not inject the failure or run tests.