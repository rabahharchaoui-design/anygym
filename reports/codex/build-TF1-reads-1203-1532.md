STATUS: HANDLED Dec 6: reviewed by Claude (reports/codex/review-batch-1206.md), NOT merged yet; waits for Grok's review and, where noted, a fresh suite: ## TF1-motionlive-1204-1427 (a2edb131) [TOUCHES APP CODE] NEEDS FULL REVIEW
# Codex backup build of PLAN item TF1-reads
Branch: codex-build-TF1-reads-1203-1532 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-reads-1203-1532
Changes:  4 files changed, 14 insertions(+), 8 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  475 passed | 1 skipped (476);Tests  5692 passed | 119 expected fail | 2 skipped (5813);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6673 tests: 134 failed, 669 skipped, 5870 passed (1.2h) (70 min) Rerun of the 134 failed: 33 passed on a second try (flaky), 101 fail again Of the 101: 99 fail the same way before this change (codex-build-TF1-reads-1203-1532^ at 7002096d), 2 are NEW Of the 2 new: 1 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  Pixel 7|tests/import.spec.ts|1.11 import history › review: grouped by exercise, unsure sets amber with the reason, questions asked, then written in order @matrix
Finished Dec 03 17:34, 110 min in all

## Codex notes
Both read-error fixes are complete, with the proof tests changed to normal passing tests.

- [Active gym proof test](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-active-gym-read.test.ts): [useActiveGym.ts:28](/Users/rabah/projects/anygym-codex-build/src/db/useActiveGym.ts:28) clears the unconfirmed gym and allows a foreground retry. **2 tests pass.**
- [Up next proof test](/Users/rabah/projects/anygym-codex-build/src/screens/workout/__tests__/codex-tfa-up-next-read-errors.test.ts): [UpNext.tsx:32](/Users/rabah/projects/anygym-codex-build/src/screens/workout/UpNext.tsx:32) withholds ideas when the profile or history read fails. **2 tests pass.**

The full Vitest run passed: 5,692 passed, 119 expected failures, and 2 skipped. The production build passed. The phone run passed 248 cases; three early failures occurred while the build was regenerating files, and all 17 cases in their stable-build retest passed.

The four files linked above are the only changed files. No commit was made.
## Fix round (Dec 04 00:38),  1 file changed, 7 insertions(+), 2 deletions(-)
- **Galaxy compact grid:** Passed in the initial phone run; no change was needed.
- **Small Android deck spacing:** Reduced the reserved notice-row height to keep the actions closer to the card. This case passed in the initial run.
- **320-floor mode switch:** Aligned the controls away from the preceding sheet’s tap position.

The initial run reproduced the mode-switch failure. Three verification requests after the changes returned reports without pass counts or failure details, so the fixes remain **unverified**.
### Full suite after the fix
Vitest: Test Files  475 passed | 1 skipped (476);Tests  5692 passed | 119 expected fail | 2 skipped (5813);
Playwright: 6673 tests: 148 failed, 669 skipped, 5856 passed (1.3h) (80 min)
Rerun of the 148 failed: 48 passed on a second try (flaky), 100 fail again
Of the 100: 93 fail the same way before this change (7002096d70380059b5ef5464c617d5f458c5d51e at 7002096d), 7 are NEW
Of the 7 new: 7 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real
RESULT: PASS (no new failures)
Finished Dec 04 00:38, 132 min in all
