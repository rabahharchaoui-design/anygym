# Codex audit audit-theme-backup-and-restore-20261210 (Dec 10 19:16, read only, from s4-run)

1. **MAJOR — STILL OPEN — Merge silently drops corrections to imported history.** [src/db/backup.ts:184](/Users/rabah/projects/anygym-codex-build2/src/db/backup.ts:184)

   Import the same history file on two phones, but correct an uncertain set to 10 reps on the first phone and leave it at 8 reps on the second. Back up the first phone and choose **Merge** on the second. Both imports have the same hash, which is based on the original file, so Merge skips the first phone’s workout and its corrected set. The second phone keeps 8 reps without being told that the backup contained a different value.

   **Fix and test:** When matching imported workouts have different saved content, show the conflict and let the user choose which version to keep. Add a test importing the same file with different review edits on two phones, then merging and checking that the difference is presented rather than silently discarded.

   **Existing coverage:** [backup-merge-3.6d.test.ts:50](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/backup-merge-3.6d.test.ts:50) checks that identical imports are not duplicated; it does not check conflicting corrections.

This was a read-only source audit. I did not run the app or tests, because their normal runners can create artifacts.