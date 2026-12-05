STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: expects a backup to restore an unfinished run, but backup.ts:36-37 drops unfinished runs on purpose; its it.fails at line 25 and 29 have no reason comment. Needs G's decision. Duplicate of #39.
# Codex tests job tfa-audit-audit-theme-backup-and-restore-20261130 on codex-build-tfa-audit-audit-theme-backup-and-restore-20261130-1130-1115 ( 1 file changed, 55 insertions(+))

Added [codex-tfa-live-run-backup.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-live-run-backup.test.ts) for the report’s sole MAJOR finding, **finding 1**. It tests both Replace and Merge with an unfinished run containing a recorded route and timing snapshot, and checks that the recovered run is paused.

Before marking the cases as expected failures, both failed with:

> `the unfinished run must survive restore: expected null not to be null`

After marking them with `it.fails`, `npx vitest run` reported **2 expected failures**. No phone test was needed for this database-level regression. No commit was made.
## Checks

 Test Files  1 passed (1)
      Tests  2 expected fail (2)
   Start at  11:16:19
   Duration  183ms (import 44%, transform 33%, tests 21%, worker 1%)

