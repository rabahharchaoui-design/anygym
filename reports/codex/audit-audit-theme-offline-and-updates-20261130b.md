# Codex audit audit-theme-offline-and-updates-20261130b (Nov 30 22:02, read only, from s4-run)

1. **MINOR — STILL OPEN: Badge and city-stamp artwork is missing offline.** [vite.config.ts:177](/Users/rabah/projects/anygym-codex-build2/vite.config.ts:177) excludes the artwork from the offline download, and no runtime cache rule saves it. [useCachedArt.ts:16](/Users/rabah/projects/anygym-codex-build2/src/ui/useCachedArt.ts:16) only shows it offline if it is in Cache Storage.

   **Counterexample:** Complete setup online, go offline, then finish your first workout. The first-workout badge shows its name in place of the artwork. Because that badge is awarded only once, the user misses its artwork at the moment it is unlocked.

   **Fix and test:** Include the finish badge and stamp artwork in the offline download. Add a production-build test that completes setup online, goes offline, finishes the first workout, and checks that the badge image loads. Existing [badge tests](/Users/rabah/projects/anygym-codex-build2/src/lib/badges/__tests__/badges-m18a.test.ts:40) cover award rules, and [finish-screen tests](/Users/rabah/projects/anygym-codex-build2/tests/finish-m18b.spec.ts:217) cover the first-workout display; they do not establish that its artwork is available offline.

This was a read-only source audit. I did not run the app or tests; the counterexample is source-traced. Prior findings in the recent reports are excluded.