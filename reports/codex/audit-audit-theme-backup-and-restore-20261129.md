# Codex audit audit-theme-backup-and-restore-20261129 (Nov 29 13:25, read only, from s4-run)

1. **MAJOR — STILL OPEN: A backup made during a run silently loses that run on restore.** [src/db/backup.ts:37](/Users/rabah/projects/anygym-codex-build2/src/db/backup.ts:37)  
   Start a run, record part of a route, and make a backup before finishing. Restore that file on another phone: both Merge and Replace discard the unfinished run, including its recorded route. The file contains the run row, but restore filters it out. The restore sheet does not warn that it will be omitted.  
   **Fix:** Include the live run snapshot in the backup and restore the run and snapshot together, or explicitly prevent backup during a run until that is supported.  
   **Existing tests:** [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) currently verifies that the unfinished run is discarded; it also covers blocking restore while a run is active on the destination.

2. **MINOR — STILL OPEN: The muscle-map body choice does not travel in a backup.** [src/lib/bodyPref.ts:38](/Users/rabah/projects/anygym-codex-build2/src/lib/bodyPref.ts:38)  
   Choose Female in Settings, back up, then restore on a fresh phone. The map uses Male because the choice is stored in local storage and is absent from the backup. Replace on an existing phone likewise keeps that phone’s choice instead of restoring the saved one.  
   **Fix:** Include the chosen body and whether it was chosen in the backup; apply them on Replace and define a Merge rule that preserves an existing destination choice. Add a round-trip test for Female on a fresh phone and a Replace test over a different choice.  
   **Existing tests:** The table round-trip test covers database tables, but not this local-storage preference.

3. **MINOR — STILL OPEN: Merge can report “Nothing new” after importing runs.** [src/screens/settings/BackupRows.tsx:85](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/BackupRows.tsx:85)  
   Merge a backup containing a finished run but no new workouts. The run is added, yet the toast says “Nothing new. Every workout is already here.” A user can reasonably conclude their run was not restored.  
   **Fix:** Return the number of runs added from `restoreMerge` and include it in the success message. Add a UI test that merges a run-only backup and checks both the saved run and the message.  
   **Existing tests:** [backup-run-4.4b.test.ts:34](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-run-4.4b.test.ts:34) covers the database restore behavior, but not this message.

This was a read-only source audit; I did not run tests or make changes.