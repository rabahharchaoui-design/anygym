# Codex audit audit-theme-backup-and-restore-20261130 (Nov 30 01:28, read only, from s4-run)

1. **MAJOR — STILL OPEN: A backup taken during a run cannot restore that run.** [src/db/backup.ts:37](/Users/rabah/projects/anygym-codex-build2/src/db/backup.ts:37)

   **Counterexample:** Start a run, record a route, and back up before ending it. Restore that file on another phone: both Merge and Replace silently discard the unfinished run, including its recorded route. The backup file contains the run, but restore filters it out.

   **Fix:** Include the live run snapshot in the backup and restore the run paused, with its route and timing intact. If restoring an active run is intentionally unsupported, block backup during a run with a clear instruction to finish it first.

   **Existing test:** [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) explicitly checks that the unfinished run is discarded; it does not protect the recorded route.

2. **MINOR — STILL OPEN: Backup omits saved appearance and haptic preferences.** [src/lib/backup.ts:62](/Users/rabah/projects/anygym-codex-build2/src/lib/backup.ts:62)

   **Counterexample:** Choose the female muscle map and turn haptics off, then back up and restore on a new phone. The map returns to male and haptics turn on because those choices are stored separately in [bodyPref.ts:38](/Users/rabah/projects/anygym-codex-build2/src/lib/bodyPref.ts:38) and [haptics.ts:25](/Users/rabah/projects/anygym-codex-build2/src/ui/haptics.ts:25), and the backup does not carry them.

   **Fix:** Include these preferences in the backup format, restore them for Replace, and define how Merge handles existing preferences. Add a round-trip test that exports both choices and verifies them after restore on a fresh phone.

   **Existing tests:** The backup tests cover database tables and workout restore; they do not cover these preferences.

This was a read-only source audit; I did not run tests or modify files.