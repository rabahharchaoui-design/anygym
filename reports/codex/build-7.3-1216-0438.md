STATUS: TESTING (fix round committed, full suite running or queued; Claude: skip this item until it says NEW)
# Codex backup build of PLAN item 7.3
Branch: codex-build-7.3-1216-0438 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-7.3-1216-0438
Changes:  15 files changed, 151 insertions(+), 69 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  595 passed | 1 skipped (596);Tests  6561 passed | 98 expected fail | 2 skipped (6661);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8251 tests: 55 failed, 1008 skipped, 7188 passed (1.4h) (83 min) Rerun of the 55 failed: 30 passed on a second try (flaky), 25 fail again Of the 25: 8 fail the same way before this change (codex-build-7.3-1216-0438^ at eeb04585), 17 are NEW Of the 17 new: 1 also fail at least once in 5 runs before this change (flaky there too), 16 are NEW for real RESULT: FAIL (16 new Playwright failures) 
Tests: FAIL (16 new Playwright failures)
New failures:
  320 floor|tests/m17d-dock.spec.ts|M17d nothing rests under the pinned Log set after 0, 1 and 4 sets @matrix
  320 floor|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  Galaxy compact|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  Pixel 7|tests/horns-3.6h2.spec.ts|one side or both @matrix › one side is start + plates and says so; it survives a reload; changing it later changes new sets only
  Pixel 7|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  Small Android|tests/horns-3.6h2.spec.ts|one side or both @matrix › one side is start + plates and says so; it survives a reload; changing it later changes new sets only
  Small Android|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone 15|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone 15|tests/verify-1.7c.spec.ts|F1. reload on list, mid rest in the exercise view, and the finish screen; back buttons
  iPhone 15|tests/verify-1.7g.spec.ts|1.7g every screen at 130% on SE
  iPhone 15|tests/verify-3.8b.spec.ts|verify 3.8b swipe hint › 4 swipe hint is hidden while the effort prompt shows; elsewhere it has real height and nothing overlaps it @matrix
  iPhone 17 Pro Max|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone 17 Pro Max|tests/verify-1.7g.spec.ts|1.7g every screen at 130% on SE
  iPhone SE|tests/matrix.spec.ts|every screen fits every phone @matrix › the workout: day list, exercise view with the rest bar, weight sheet, picker, finish
  iPhone SE|tests/verify-1.7g.spec.ts|1.7g every screen at 130% on SE
  iPhone SE|tests/verify-3.8.spec.ts|verify 3.8 › 10 layout and tap targets: coach card, sheets, Settings, effort, Fresh at all sizes @matrix
Finished Dec 16 09:52, 129 min in all

## Codex notes
**Item 7.3 is not ready for handoff:** the latest phone regression batch still has three failures, including an offline module import error.

The work in this copy reduces the measured initial JavaScript to **390.8 KiB gzip**, with Today included. It defers screen code, the gym sheet, and the worked-lately drawing; adds a 192 px maskable install icon; and adds offline, install, and bundle-budget checks.

Changed files are:

- Startup and screens: [App.tsx](/Users/rabah/projects/anygym-codex-build/src/App.tsx), [AppShell.tsx](/Users/rabah/projects/anygym-codex-build/src/components/AppShell.tsx), [GymPill.tsx](/Users/rabah/projects/anygym-codex-build/src/components/GymPill.tsx), [TodayScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/TodayScreen.tsx), [FreshMuscles.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/today/FreshMuscles.tsx), and [lazyScreens.ts](/Users/rabah/projects/anygym-codex-build/src/screens/lazyScreens.ts).
- Muscle-name extraction: [regions.ts](/Users/rabah/projects/anygym-codex-build/src/lib/bodyArt/regions.ts), [bodyArt/index.ts](/Users/rabah/projects/anygym-codex-build/src/lib/bodyArt/index.ts), [coachData.ts](/Users/rabah/projects/anygym-codex-build/src/db/coachData.ts), and [fresh.ts](/Users/rabah/projects/anygym-codex-build/src/lib/coach/fresh.ts).
- Install and tests: [vite.config.ts](/Users/rabah/projects/anygym-codex-build/vite.config.ts), [icon-192-maskable.png](/Users/rabah/projects/anygym-codex-build/public/icons/icon-192-maskable.png), [icons-m8.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/icons-m8.spec.ts), [offline-install-7.3.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/offline-install-7.3.spec.ts), and [body-regions-7.3.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/body-regions-7.3.test.ts).

`npm run build` passed. The clean Vitest run passed **6,561 tests** across 595 files; it began shortly before the final stylesheet adjustment. The latest phone batch passed **201 tests** and failed three: an offline module import error on iPhone SE, a service-worker readiness timeout in the new offline test, and a gym-sheet timing assertion on Pixel 7. Earlier phone runs were affected by concurrent builds and load; the full set of specs covering changed screens has not passed.

The city list is also unfinished: it is not present in this checkout and is assigned to later item 4.7, so its lazy loading could not be verified. No commit was made.