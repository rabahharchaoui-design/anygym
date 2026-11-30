# Codex audit audit-theme-backup-and-restore-20261130b (Nov 30 22:13, read only, from s4-run)

1. **MINOR — STILL OPEN: Run settings are missing from backups.** [src/db/runSetup.ts:23](/Users/rabah/projects/anygym-codex-build2/src/db/runSetup.ts:23), [src/lib/backup.ts:75](/Users/rabah/projects/anygym-codex-build2/src/lib/backup.ts:75)

   Turn the run voice coach off, back up, and restore on a fresh phone. The coach is on again because the setting is stored in `kv`, which the backup excludes. The remembered run type and goals are omitted too. Replace on another phone also leaves that phone’s run settings in place.

   **Fix and test:** Include the run setup in the backup, apply it on Replace, and define a Merge rule for an existing destination setting. Add a round-trip test with voice off and a selected goal, plus a Replace test over different settings.

   **Existing tests:** [runVoice-m14.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/runVoice-m14.test.ts:19) and [runSetup-4.2.test.ts](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/runSetup-4.2.test.ts:19) cover saving and reading the settings, not backup and restore.

2. **MINOR — STILL OPEN: Hidden plan tips reappear after restore.** [src/screens/plans/coachTipsHidden.ts:20](/Users/rabah/projects/anygym-codex-build2/src/screens/plans/coachTipsHidden.ts:20)

   Hide coach tips for a plan, back up, and restore on a fresh phone. The tips appear again because the per-plan choice is stored in local storage and is absent from the backup.

   **Fix and test:** Include hidden plan IDs in the backup, restore them on Replace, and define how Merge combines them. Add a round-trip test that hides a plan’s tips and verifies they remain hidden after restore.

   **Existing test:** [order-3.4a.spec.ts:216](/Users/rabah/projects/anygym-codex-build2/tests/order-3.4a.spec.ts:216) covers hiding tips and Undo, not backup and restore.

This was a read-only source audit. I did not run the app or tests.