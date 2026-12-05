# Codex audit audit-theme-backup-and-restore-20261201 (Dec 01 03:50, read only, from s4-run)

1. **MINOR — STILL OPEN: Custom run intervals are missing from backups.** [src/lib/backup.ts:75](/Users/rabah/projects/anygym-codex-build2/src/lib/backup.ts:75)

   Create a custom interval workout in Run, back up, then restore on a new phone. The custom blocks are gone because they are saved in the excluded `kv` table by [runSetup.ts:23](/Users/rabah/projects/anygym-codex-build2/src/db/runSetup.ts:23).

   **Fix:** Include the saved run setup in the backup, restore it on Replace, and preserve an existing destination setup on Merge. Add a round-trip test with custom interval blocks. Existing run-setup tests cover saving and reading on one phone; they do not cover backup and restore.

2. **MINOR — STILL OPEN: The restore preview does not show runs.** [src/lib/backup.ts:369](/Users/rabah/projects/anygym-codex-build2/src/lib/backup.ts:369)

   Back up a phone with a finished run and no workouts, then choose the file under Restore. The preview says it contains zero workouts and sets without mentioning the run, even though restoring it will add that run. The user cannot tell from the required preview whether their run history is in the file.

   **Fix:** Count finished runs in the backup summary and show that count in the restore sheet. Add a UI test for a backup containing a finished run and no workouts. [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) covers restoring the finished run, but not the preview.

This was a read-only source audit; I did not run tests or change files.