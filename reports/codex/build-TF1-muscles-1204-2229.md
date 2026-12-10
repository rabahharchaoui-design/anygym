STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-muscles
Branch: codex-build-TF1-muscles-1204-2229 (based on codex-build-TF1-pickschedule-1203-1544). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-muscles-1204-2229
Changes:  4 files changed, 39 insertions(+), 3 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  478 passed | 1 skipped (479);Tests  5695 passed | 122 expected fail | 2 skipped (5819);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6673 tests: 177 failed, 669 skipped, 5827 passed (1.4h) (83 min) Rerun of the 177 failed: 69 passed on a second try (flaky), 108 fail again Of the 108: 93 fail the same way before this change (codex-build-TF1-muscles-1204-2229^ at 3af74649), 15 are NEW Of the 15 new: 10 also fail at least once in 5 runs before this change (flaky there too), 5 are NEW for real RESULT: FAIL (5 new Playwright failures) 
Tests: FAIL (5 new Playwright failures)
New failures:
  Galaxy compact|tests/review-3.5i.spec.ts|grid is the default: 9 moving tiles, tap wrong and clear, hold for Fix, Approve saves the screen and brings the next 9 @matrix
  Pixel 7|tests/verify-3.8c.spec.ts|verify 3.8c › C1+C2 quick workout: chip, auto return ~2.5 s, one prompt row, 48pt chips, tap saves, reload persists @matrix
  iPhone 15|tests/gate-3.5g.spec.ts|3.5g gate fixes › (12) the effort question is asked on the day list row only @matrix
  iPhone 15|tests/verify-1.11a.spec.ts|double tap and rapid taps on Send deliver one report; reload mid-offline-queue keeps one
  iPhone 17 Pro Max|tests/verify-gate-s1-final.spec.ts|a. warm up pick is for that row only; working rows keep 185; Total lifted skips warm ups in header, finish and History; e. chips and numbering
Finished Dec 06 10:39, 187 min in all

## Codex notes
The two fixes are implemented, but **the change is not ready for handover**: full-suite, build, and phone verification remain incomplete.

- **Major:** [deadlift proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-muscle-primaries.test.ts) passes with [training.ts:35](/Users/rabah/projects/anygym-codex-build/src/db/training.ts:35) counting supported exercise-sheet primaries.
- **Minor:** [press-fact proof test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-press-fact.test.ts) passes with the wording corrected in [coach-facts.json:10](/Users/rabah/projects/anygym-codex-build/data/coach-facts.json:10).

Both proofs reproduced their reported failures before the fixes. The focused run passed **60 tests** across nine files. No existing History tests required changes: their fixtures use other exercises, and the focused History tests passed. History wording code was untouched.

The full Vitest run reported failures in several long-running tests and had not completed; isolated reruns were still pending. The build passed TypeScript and bundling but had not completed its remaining checks. The phone helper returned twice without a pass count or failure details, so phone tests are unverified. No commit was made.
## Fix round (Dec 10 18:15)
Codex made no changes. Left for Claude's review.
