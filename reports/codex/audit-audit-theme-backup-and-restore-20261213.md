# Codex audit audit-theme-backup-and-restore-20261213 (Dec 13 00:15, read only, from s4-run)

1. **MAJOR — STILL OPEN — A backup taken during a run silently loses that run on restore.** [src/db/backup.ts:39](/Users/rabah/projects/anygym-codex-build2/src/db/backup.ts:39)

   Start a run, record part of a route, then back up from You while the run is still active. Restore that file on another phone: both Merge and Replace discard the unfinished run, including its recorded route, without warning. The backup action says it saves everything.

   **Fix and test:** Preserve the recorded run in a recoverable form, or block backup during a run and tell the user to finish it first. Add a test that backs up during a run and verifies the user cannot receive a successful backup that silently loses the recorded route. Existing coverage in [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) explicitly checks that an active run is discarded; it does not check that the user is warned.

2. **MINOR — STILL OPEN — Backup omits saved preferences.** [src/lib/backup.ts:78](/Users/rabah/projects/anygym-codex-build2/src/lib/backup.ts:78)

   Turn off the voice coach, choose the female muscle map, and turn off haptics. Back up and restore on a new phone: those choices revert to their defaults because the run setup is stored in `kv`, while the body and haptics choices are stored in local storage; none is included in the file.

   **Fix and test:** Add these user preferences to the backup format and restore them on Replace, with a defined Merge rule. Add a round-trip test for all three choices. Existing [runVoice-m14.test.ts:24](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/runVoice-m14.test.ts:24) covers saving the voice choice on one phone, but not backup and restore.

This was a read-only source audit. I did not run tests because their normal runners can write files.