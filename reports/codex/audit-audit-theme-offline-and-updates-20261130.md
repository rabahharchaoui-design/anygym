# Codex audit audit-theme-offline-and-updates-20261130 (Nov 30 00:30, read only, from s4-run)

1. **MAJOR — STILL OPEN: Exercise demos can be missing on a first offline workout.** [vite.config.ts:177](/Users/rabah/projects/anygym-codex-build2/vite.config.ts:177) excludes exercise photos from the app download, and [useWarmPlanPhotos.ts:17](/Users/rabah/projects/anygym-codex-build2/src/hooks/useWarmPlanPhotos.ts:17) downloads only the current plan’s photos. Open the app online for the first time, then go offline and choose a Quick workout exercise outside that plan that you have not viewed before. Its form photos are unavailable, despite SPEC’s requirement that everything work offline after first load.

   **Fix:** Make all eligible exercise demo frames available in the offline download, and provide a reliable indication when that download is complete. Add a production-build test that starts with an empty cache, completes the first online load, goes offline, and opens an unvisited exercise outside the current plan.

   **Existing coverage:** The photo-cache tests cover missing frames, and the plan-warming test covers resuming a plan download. The offline workout test does not establish that an unvisited Quick exercise’s photos are available.

2. **MAJOR — STILL OPEN: An update can remove files needed by a workout that has just started.** [pwa.ts:29](/Users/rabah/projects/anygym-codex-build2/src/pwa.ts:29) can ask the waiting service worker to activate after finding the app idle. If a workout starts before activation completes, the later check at [pwa.ts:26](/Users/rabah/projects/anygym-codex-build2/src/pwa.ts:26) prevents the reload, but the new worker has already taken control and can remove old precached files. If the user then goes offline and opens a screen whose old code has not yet loaded, such as a lazily loaded settings screen, that screen can fail to open.

   **Fix:** Keep the previous release’s cached files available to pages still running that release, and remove them only after those pages have reloaded or closed. Add a two-release service-worker test that starts a workout between the idle check and activation, goes offline, and opens an old, previously unloaded screen.

   **Existing coverage:** The update tests check that an active workout prevents the reload; they do not exercise real service-worker activation and old cached files in this timing window.

This was a read-only source audit. I did not run the app or tests, so the update timing scenario is source-traced rather than reproduced on an iPhone.