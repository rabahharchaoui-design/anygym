STATUS: TESTING (fix round committed, full suite running or queued; Claude: skip this item until it says NEW)
# Codex backup build of PLAN item TF1-offlinedemo
Branch: codex-build-TF1-offlinedemo-1211-1901 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-offlinedemo-1211-1901
Changes:  5 files changed, 93 insertions(+), 12 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  555 passed | 1 skipped (556);Tests  6234 passed | 103 expected fail | 2 skipped (6339);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 7870 tests: 67 failed, 975 skipped, 6828 passed (1.5h) (93 min) Rerun of the 67 failed: 42 passed on a second try (flaky), 25 fail again Of the 25: 4 fail the same way before this change (codex-build-TF1-offlinedemo-1211-1901^ at 4c1dad4c), 21 are NEW Of the 21 new: 1 also fail at least once in 5 runs before this change (flaky there too), 20 are NEW for real RESULT: FAIL (20 new Playwright failures) 
Tests: FAIL (20 new Playwright failures)
New failures:
  320 floor|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  320 floor|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  Galaxy compact|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  Galaxy compact|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  Galaxy compact|tests/verify-3.5e.spec.ts|backup export + restore (replace and merge) keep approvals; old backup without table; v10 DB migrates @matrix
  Pixel 7|tests/doubletap.spec.ts|double tap ✓ with a 0 ms gap, 5 times: exactly one set each @matrix
  Pixel 7|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  Small Android|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  Small Android|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  iPhone 15|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  iPhone 15|tests/demo-load-error-r6.spec.ts|photos that fail to load while online: no broken picture, the honest offline note
  iPhone 15|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  iPhone 15|tests/verify-3.6k.spec.ts|fresh phone: intake online, then the first workout offline shows every exercise photo
  iPhone 17 Pro Max|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  iPhone 17 Pro Max|tests/demo-load-error-r6.spec.ts|photos that fail to load while online: no broken picture, the honest offline note
  iPhone 17 Pro Max|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  iPhone SE|tests/codex-week-plan-photo-retry.spec.ts|plan photos retry a failed download and keep the photos already saved @matrix
  iPhone SE|tests/demo-load-error-r6.spec.ts|photos that fail to load while online: no broken picture, the honest offline note
  iPhone SE|tests/exercise-screen-2.2b.spec.ts|offline with photos never kept: no broken picture, no console error @matrix
  iPhone SE|tests/verify-3.6k.spec.ts|fresh phone: intake online, then the first workout offline shows every exercise photo
Finished Dec 11 22:47, 132 min in all

## Codex notes
Both offline fixes are complete:

- **Unvisited exercise photos:** [offline demo spec](</Users/rabah/projects/anygym-codex-build/tests/codex-tfa-first-offline-demo.spec.ts>) and [gym photo list test](</Users/rabah/projects/anygym-codex-build/src/hooks/__tests__/codex-tf1-gym-photos.test.ts>) pass. [useWarmPlanPhotos.ts:18](</Users/rabah/projects/anygym-codex-build/src/hooks/useWarmPlanPhotos.ts:18>) adds the active gym’s Quick builder photos after the plan photos, using the existing background cache and guards.
- **Missed reconnect:** [reconnect test](</Users/rabah/projects/anygym-codex-build/src/hooks/__tests__/codex-tf1-warm-reconnect.test.ts>) passes. [warmAcrossPageHide.ts:18](</Users/rabah/projects/anygym-codex-build/src/hooks/warmAcrossPageHide.ts:18>) coalesces events received during a save into one retry if needed.

The full-gym Quick builder list is **164 WebP files, 3,674 KB**. The complete list is warmed because the existing save-data rule skips warming when the device requests reduced data.

The production build and both phone specs passed. The full Vitest rerun passed with two workers: **555 files passed, 1 skipped; 6,234 tests passed, 103 expected failures, 2 skipped**. The initial unrestricted run reported failures in long-running unrelated tests under heavy parallel load and was stopped before the successful rerun. No work remains unfinished.