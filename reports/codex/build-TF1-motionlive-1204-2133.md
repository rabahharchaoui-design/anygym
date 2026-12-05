STATUS: FAILED (not handed over: FAIL (Vitest failures))
# Codex backup build of PLAN item TF1-motionlive
Branch: codex-build-TF1-motionlive-1204-2133 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-motionlive-1204-2133
Changes:  6 files changed, 97 insertions(+), 8 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  11 failed | 468 passed | 1 skipped (480);Tests  11 failed | 5710 passed | 123 expected fail | 2 skipped (5846);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6717 tests: 178 failed, 674 skipped, 5865 passed (1.9h) (115 min) Rerun of the 178 failed: 137 passed on a second try (flaky), 41 fail again Of the 41: 32 fail the same way before this change (codex-build-TF1-motionlive-1204-2133^ at 507053a1), 9 are NEW Of the 9 new: 7 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (Vitest failures) 
Tests: FAIL (Vitest failures)

## Codex notes
The three fixes are implemented, but **the change is not ready for handoff**: post-fix phone tests did not run, and the full Vitest run did not complete successfully.

- Sheet swipe: [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-sheet-motion.spec.ts), [fix](/Users/rabah/projects/anygym-codex-build/src/ui/Sheet.tsx:202) recognizes the grabber pan without moving the sheet; post-fix result unverified.
- Messages: [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-toast-motion.spec.ts), [fix](/Users/rabah/projects/anygym-codex-build/src/ui/Toast.tsx:42) reads the live preference; post-fix result unverified.
- Coach tips: [proof test](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-coach-motion.spec.ts), [fix](/Users/rabah/projects/anygym-codex-build/src/screens/plans/CoachTips.tsx:26) reads the live preference; post-fix result unverified.

Before the fixes, all three expected-failure proofs failed for the reported reasons on the phone profiles. The final build passed, as did 32 existing focused unit tests. Repeated post-fix phone requests returned failed runs with zero cases recorded. The full Vitest retry reported failures in unrelated long-running plan tests and was stopped before final diagnostics.

The six changed files remain uncommitted. A successful post-fix phone run and a completed full unit suite are still required.