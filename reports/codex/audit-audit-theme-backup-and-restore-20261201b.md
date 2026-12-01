# Codex audit audit-theme-backup-and-restore-20261201b (Dec 01 12:11, read only, from s4-run)

1. **MINOR — STILL OPEN: Core exercise review decisions are missing from backups.** [src/db/review.ts:23](/Users/rabah/projects/anygym-codex-build2/src/db/review.ts:23)

   In the owner Review screen, mark exercises as approved or needing fixes, then make a backup and restore it on a fresh phone. The review progress and notes are gone: the decisions are stored in `kv`, which the backup excludes. Replace on another phone also leaves that phone’s review decisions in place.

   **Fix and test:** Include the core review decisions in the backup, restore them on Replace, and define how Merge resolves decisions for the same exercise. Add a round-trip test with an approval and a fix-cues note, plus a Replace test over different decisions.

   **Existing tests:** [review-3.5v.test.ts:20](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/review-3.5v.test.ts:20) covers saving and undoing decisions, but not backup and restore.

This was a read-only source audit. I did not run the app or tests, and I excluded problems listed in recent reports.