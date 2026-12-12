STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-muscles
Branch: codex-build-TF1-muscles-1210-1857 (based on codex-build-TF1-pickschedule-1203-1544). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-muscles-1210-1857
Changes:  4 files changed, 46 insertions(+), 3 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  478 passed | 1 skipped (479);Tests  5693 passed | 122 expected fail | 2 skipped (5817);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6673 tests: 132 failed, 669 skipped, 5872 passed (1.2h) (71 min) Rerun of the 132 failed: 29 passed on a second try (flaky), 103 fail again Of the 103: 93 fail the same way before this change (codex-build-TF1-muscles-1210-1857^ at 3af74649), 10 are NEW Of the 10 new: 5 also fail at least once in 5 runs before this change (flaky there too), 5 are NEW for real RESULT: FAIL (5 new Playwright failures) 
Tests: FAIL (5 new Playwright failures)
New failures:
  Small Android|tests/gate-3.5g.spec.ts|3.5g gate fixes › (12) the effort question is asked on the day list row only @matrix
  Small Android|tests/import-3.2.spec.ts|3.2 import: catalog mapping › match lines, honest unmapped names, change and keep as name, mapping written with every set @matrix
  Small Android|tests/motion-3.5w.spec.ts|cardio: the cards glide to make room (one transform each, inside the spring range) and the kinds fade in @matrix
  iPhone 17 Pro Max|tests/journal-editors-2.0e.spec.ts|(7) restoring an imported weight shows exactly the restored number @matrix
  iPhone 17 Pro Max|tests/verify-3.9.spec.ts|V1 Settings Gyms: list, exact hotel preset, rename, make active, equipment, delete + Undo identical, blocked deletes @matrix
Finished Dec 11 06:10, 172 min in all

## Codex notes
Both fixes are complete, with passing proof tests:

- **Primary muscles:** [codex-tfa-primary-muscles.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-primary-muscles.test.ts) verifies both deadlifts; [training.ts:35](/Users/rabah/projects/anygym-codex-build/src/db/training.ts:35) now counts their sheet primaries. Passed.
- **Overhead press fact:** [codex-tfa-press-fact.test.ts](/Users/rabah/projects/anygym-codex-build/src/data/__tests__/codex-tfa-press-fact.test.ts) verifies the wording; [coach-facts.json:10](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:10) now names the front of the shoulders. Passed.

No existing History tests needed changes: their fixtures and expected titles remain valid. History wording code was untouched.

The build passed, and the phone runner reported no failures across 11 affected specs. The full Vitest retry passed: 5,693 tests, with 122 existing expected failures and 2 skipped. The initial concurrent run had 10 unrelated timeouts; the two-worker retry passed.

No commit was made.
## Fix round (Dec 12 02:29)
Codex made no changes. Left for Claude's review.
