# Codex audit audit-theme-backup-and-restore-20261205 (Dec 05 15:18, read only, from s4-run)

1. **MAJOR — STILL OPEN — A backup taken during a run loses that run on restore.** [src/db/backup.ts:38](/Users/rabah/projects/anygym-codex-build2/src/db/backup.ts:38)

   Start a run, record part of a route, and back up before finishing. Restore the file on another phone: both Merge and Replace discard the unfinished run and its recorded route without warning.

   **Fix and test:** Preserve the recorded run as an interrupted, non-active run, or warn and prevent the backup until the run is finished. Add a test that backs up mid-run and verifies the route remains accessible after both restore modes.

   **Existing coverage:** [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) explicitly checks the current discard behavior. [The golden backup test](/Users/rabah/projects/anygym-codex-build2/tests/golden/06-backup-export-import.spec.ts:32) covers finished runs.

2. **MINOR — STILL OPEN — Muscle-map and haptic choices do not travel in backups.** [src/lib/bodyPref.ts:38](/Users/rabah/projects/anygym-codex-build2/src/lib/bodyPref.ts:38), [src/ui/haptics.ts:25](/Users/rabah/projects/anygym-codex-build2/src/ui/haptics.ts:25)

   Choose the female muscle map and turn haptics off, then back up and restore on a fresh phone. The map returns to male and haptics turn on because these choices are stored outside the data included in the backup.

   **Fix and test:** Include both choices in the backup, apply them on Replace, and define how Merge handles a choice already made on the destination. Add a round-trip test for both settings.

   **Existing coverage:** The finished-run and workout round-trip tests do not check these preferences.

This was a read-only source audit; I did not run the app or tests.