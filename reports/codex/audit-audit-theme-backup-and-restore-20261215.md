# Codex audit audit-theme-backup-and-restore-20261215 (Dec 15 00:24, read only, from s4-run)

1. **MINOR — STILL OPEN — Merge can say “Nothing new” after restoring runs.** [src/lib/restoreWords.ts:7](/Users/rabah/projects/anygym-codex-build2/src/lib/restoreWords.ts:7)

   Create a backup containing a finished run, then merge it on a phone that already has all of the backup’s workouts but does not have that run. The run is added, but the message says “Nothing new. Every workout is already here.” The restore preview also lists workouts, sets and gyms without mentioning runs, so the user cannot tell from either message that the run was in the file and restored.

   **Fix and test:** Include the number of finished runs in the preview and return the number added by Merge and Replace. Use those counts in the result message; say “Nothing new” only when no records were added. Add a test that merges a backup with one new run and no new workouts and checks both the saved run and the message.

   **Existing coverage:** [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) checks that finished runs survive both restore modes; [06-backup-export-import.spec.ts:59](/Users/rabah/projects/anygym-codex-build2/tests/golden/06-backup-export-import.spec.ts:59) checks a Replace with runs. Neither checks the run-only Merge message.

This was a read-only source audit; I did not run tests because their normal runners can write files.