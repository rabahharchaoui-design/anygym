# Codex audit audit-theme-backup-and-restore-20261203 (Dec 03 15:17, read only, from s4-run)

1. **MINOR — STILL OPEN — Crash-report preference is missing from backups.** [src/lib/backup.ts:75](/Users/rabah/projects/anygym-codex-build2/src/lib/backup.ts:75)

   Turn off **Send crash reports**, back up, and restore on a fresh phone. The preference is excluded from the file, so the new phone uses the default of on and can send subsequent crash reports.

   **Fix and test:** Include the saved crash-report preference in the backup. Apply it on Replace and preserve an existing destination choice on Merge. Add a round-trip test that turns reporting off, restores to a fresh phone, and verifies it stays off.

   **Existing coverage:** [privacy.test.ts:104](/Users/rabah/projects/anygym-codex-build2/src/lib/reporting/__tests__/privacy.test.ts:104) explicitly checks that the preference is excluded; [capture.test.ts:114](/Users/rabah/projects/anygym-codex-build2/src/lib/reporting/__tests__/capture.test.ts:114) checks that crashes are not sent while reporting is off.

This was a read-only source audit. I did not run tests or change files.