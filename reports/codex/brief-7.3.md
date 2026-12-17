Codex brief for PLAN item 7.3, written Dec 17 00:51 at commit 2f9aba89. SPEC.md wins if they disagree; code may have moved since.

## 1. Scope, applicable SPEC, and acceptance

- [PLAN.md:143](/Users/rabah/projects/anygym/PLAN.md:143): offline test after first load, install checks, initial JavaScript under 400 KB gzip, and lazy-loaded map and city list.
- [SPEC.md §0](/Users/rabah/projects/anygym/SPEC.md:7): the app works offline after its first load; do not invent missing data.
- [SPEC.md §1](/Users/rabah/projects/anygym/SPEC.md:16): installable PWA at `/anygym/`; standalone, portrait, black manifest colors, 180 px Apple icon, and 192/512 px maskable icons.
- [SPEC.md §12.8](/Users/rabah/projects/anygym/SPEC.md:316): city lookup uses an offline GeoNames list, without a network lookup.
- [SPEC.md §12.10](/Users/rabah/projects/anygym/SPEC.md:325): without tiles, GPS and stats work and the route appears on a dark map with “Map offline.”
- [SPEC.md §13.2–13.4](/Users/rabah/projects/anygym/SPEC.md:353): no layout shifts or console errors; preserve usable loading, retry, accessibility, and the device matrix.
- Acceptance: after a completed online install/precache, reload offline and use core workout flows, including a previously unopened lazy screen.
- Acceptance: exercise photos not cached must use the existing honest fallback; map tiles need not be available offline.
- Acceptance: production manifest, icon dimensions, icon purposes, base path, start URL, scope, and service worker are correct.
- Acceptance: gzip the complete initial static JavaScript dependency graph, excluding images; use **less than 400,000 bytes** as the conservative interpretation of “400 KB.”
- Acceptance: MapLibre is absent from that graph; its code is available offline after the service worker finishes precaching.
- Acceptance for the city list is **blocked by scope/order**: PLAN 4.7 has not built the list. Do not claim it was verified.
- Record actual production-build byte counts and full verification results; distinguish automated install checks from a physical Home Screen install.

## 2. Implementation map

- [src/App.tsx](/Users/rabah/projects/anygym/src/App.tsx): inspect static imports first; split additional route screens only where measured dependency savings justify it.
- Preserve `App()`’s `IntakeGate`, `useWarmPlanPhotos`, navigation, and `preloadRun` / `preloadTabs` behavior unless tests justify a change.
- [src/screens/lazyScreens.ts](/Users/rabah/projects/anygym/src/screens/lazyScreens.ts): put deferred routes through existing `lazyScreen`; supply a title and Back destination for pushed screens.
- [src/components/LazyScreen.tsx](/Users/rabah/projects/anygym/src/components/LazyScreen.tsx): reuse its `Screen`, `preload`, load boundary, and retry behavior; avoid a second lazy-loading framework.
- [src/components/GymPill.tsx](/Users/rabah/projects/anygym/src/components/GymPill.tsx): `GymSheet` is statically imported; consider deferring the sheet while keeping the pill and check-row behavior immediate.
- [src/screens/TodayScreen.tsx](/Users/rabah/projects/anygym/src/screens/TodayScreen.tsx): measure the cost of `FreshMuscles` and other optional UI; reserve its existing layout when deferring it.
- [src/lib/bodyArt/index.ts](/Users/rabah/projects/anygym/src/lib/bodyArt/index.ts), [src/lib/coach/fresh.ts](/Users/rabah/projects/anygym/src/lib/coach/fresh.ts), and [src/db/coachData.ts](/Users/rabah/projects/anygym/src/db/coachData.ts): inspect whether name-only imports pull in drawing data.
- If confirmed, extract the small shared name/region mapping into a pure `src/lib/bodyArt/names.ts` and re-export it; change consumers to import the narrow module.
- Do not duplicate muscle mappings or change the coach’s no-bad-data decisions.
- [src/screens/run/RunMap.tsx](/Users/rabah/projects/anygym/src/screens/run/RunMap.tsx): `loadMap()` already dynamically imports `RunMapGl`; verify the built graph rather than adding another split.
- [vite.config.ts](/Users/rabah/projects/anygym/vite.config.ts): retain `registerType: 'prompt'`, `/anygym/` scope, and Workbox precaching of application chunks.
- Add a 192 px maskable manifest entry and corresponding `public/icons/icon-192-maskable.png`, derived from the approved Diagonal art with a safe zone.
- [tests/icons-m8.spec.ts](/Users/rabah/projects/anygym/tests/icons-m8.spec.ts): update the exact icon list and precache assertions for that new asset.
- [scripts/perf-budget.mjs](/Users/rabah/projects/anygym/scripts/perf-budget.mjs): `initialScripts()` and `measure()` already traverse static imports and gzip each file.
- Its existing baseline is 528,915 bytes plus 10% growth, so it does **not** enforce 7.3’s ceiling.
- Have the tooling owner add an absolute ceiling to that existing guard and keep the growth guard; `.github/workflows/deploy.yml` already invokes `npm run perf:bundle`.
- [scripts/make-icons.mjs](/Users/rabah/projects/anygym/scripts/make-icons.mjs): have the tooling owner update the generator so future icon regeneration preserves the new maskable asset.
- Create `tests/offline-install-7.3.spec.ts` for the end-to-end checks below; reuse [tests/fixtures.ts](/Users/rabah/projects/anygym/tests/fixtures.ts).
- Add a focused Vitest file beside any extracted pure helper; only add helper tests when extraction changes a real boundary.
- `scripts/` is Claude-owned under [docs/who-does-what.md](/Users/rabah/projects/anygym/docs/who-does-what.md:1); Codex should flag those changes for Claude, not edit them.
- `7.3` is currently listed in `.codex-lane`; Codex implementation belongs on a `codex-build-*` branch and must not merge or tick the plan.

## 3. Data and migration

- No user-data model change is needed for offline caching, lazy loading, icons, or a bundle guard.
- Do not add a Dexie version or modify [src/db/schema.ts](/Users/rabah/projects/anygym/src/db/schema.ts); current schema is version 13.
- Preserve IndexedDB records and existing transactional workout writes across reloads and service-worker updates.
- The future city dataset is shipped static data, not a reason to migrate Dexie in this item.
- Existing [src/lib/run/city.ts](/Users/rabah/projects/anygym/src/lib/run/city.ts) identifies a moment from an already stored city; it is not the 4.7 lookup.

## 4. Edge cases and handling

- First page load is not equivalent to offline readiness: wait for an active service worker **and control of the page**, then verify precache completion before `context.setOffline(true)`.
- A newly installed worker may not control the first document; reload online and wait for control before testing offline navigation.
- Test a screen never visited or preloaded before going offline; otherwise the browser’s module cache can hide missing precache entries.
- A failed WebKit module import can remain failed for the page lifetime; preserve `lazyScreen`’s safe reload/retry logic.
- Never reload an active workout or run to recover a chunk; preserve [src/pwa.ts](/Users/rabah/projects/anygym/src/pwa.ts) update deferral.
- A service-worker update and a stale tab can reference different hashed chunks; test the existing update and recovery paths after splitting.
- Deferring `GymSheet` must not lose the opening tap, expose a blank sheet, or break its in-workout restrictions.
- Deferring Today content must not move the week ring, Start, or controls when the chunk resolves.
- Workbox intentionally excludes exercise photos, badge/stamp art, and candidate data from precache; retain their existing fallbacks and cache policy.
- Test navigation under `/anygym/`, including offline reload at a hash route; do not accidentally resolve icon or chunk URLs from `/`.
- A static graph alone does not measure `App()`’s delayed preloads; report those separately so “initial” cannot conceal extra startup traffic.
- Keep the budget check fail-closed if an expected script or static dependency is missing; the present traversal silently skips missing files.

## 5. Tests and verification

- Vitest: name/region extraction returns the same known mappings and unknown handling as the existing public API.
- Vitest for the budget helper, with tooling-owner changes: fixture graph counts entry, modulepreload, and transitive static imports once each.
- The same test excludes dynamic imports and images, rejects missing dependencies, and checks 399,999 passes while 400,000 fails.
- Playwright, iPhone SE and 17 Pro Max: fresh online load, wait for worker control, go offline, reload, and reach Today without console errors.
- Offline workout test: open an unvisited deferred route, start a workout, log a set, reload, and assert the exact saved set survives.
- Offline navigation test: open History, Plans, You, and Run after readiness; assert no load-error or blank screen.
- Offline map test: simulate location, assert stats advance and route remains usable with “Map offline” when tiles fail.
- Missing-chunk test: reuse [tests/run-load-r1.spec.ts](/Users/rabah/projects/anygym/tests/run-load-r1.spec.ts) patterns to assert retry and active-session protection.
- Install test: inspect served manifest and icons, image dimensions, maskable purposes, Apple link, scope, orientation, colors, and precache entries.
- Run [tests/icons-m8.spec.ts](/Users/rabah/projects/anygym/tests/icons-m8.spec.ts), [tests/precache-r4.spec.ts](/Users/rabah/projects/anygym/tests/precache-r4.spec.ts), and existing offline workout regression specs.
- Run `npm run check`, production `npm run build`, `npm run perf:bundle`, and focused `npm run pw -- <spec>`; then required full CI/matrix checks.
- Measure the **production** build separately: Playwright’s default build sets `VITE_DEV_PREVIEW=1`.
- A real iPhone Add to Home Screen launch and Android install prompt/icon clipping remain manual checks; Playwright metadata assertions cannot prove them.

## 6. Risks and existing conflicts

- [reports/codex/build-7.3-1216-0438.md](/Users/rabah/projects/anygym/reports/codex/build-7.3-1216-0438.md) reports a failed earlier attempt, including offline module-import errors and new phone regressions.
- [reports/codex/build-7.3-1216-1428.md](/Users/rabah/projects/anygym/reports/codex/build-7.3-1216-1428.md) reports another unfinished attempt; its header says build failed while its notes say it passed. Treat both as leads, not verified results.
- The first attempt changed workout spacing to address regressions; do not carry those CSS changes over without reproducing their cause.
- Current `icon-192.png` is `purpose: any`; only the 512 px icon is maskable, contrary to the literal SPEC requirement.
- PLAN 4.7 owns the missing city lookup, so 7.3 cannot fully prove that future list’s lazy loading today.
- SPEC’s broad offline promise and the deliberate photo/tile exceptions need the existing honest fallback behavior preserved and explicitly tested.
- Splitting code can reduce initial execution while Workbox still downloads all precached chunks; report both startup graph size and precache cost.
- This brief is read-only; no repository files were changed.