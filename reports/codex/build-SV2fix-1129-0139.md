STATUS: HANDLED Nov 29: NOT merged. Grok (handoff, 3:55 AM) and Codex's own notes agree it is incomplete: fixes A to C of reports/codex/review-SV2-1128-0318.md are not done. Stays in Codex's lane as job:SV2fix.
# Codex backup build of PLAN item SV2fix
Branch: codex-build-SV2fix-1129-0139 (based on codex-build-SV2-1128-0318). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-SV2fix-1129-0139
Changes:  9 files changed, 60 insertions(+), 32 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  433 passed | 1 skipped (434);Tests  5496 passed | 94 expected fail | 2 skipped (5592);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6127 tests: 44 failed, 528 skipped, 5555 passed (1.1h) (65 min) Rerun of the 44 failed: 17 passed on a second try (flaky), 27 fail again Of the 27: 26 fail the same way before this change (codex-build-SV2fix-1129-0139^ at 18f4110a), 1 are NEW Of the 1 new: 1 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
**SV2fix is incomplete and is not ready to merge.** I fixed the hydration regression in D and the legacy-receipt acknowledgment path in E, with regression tests that failed before the fixes. I also made the small refactors in F and removed the unrelated foundation-spec retry.

The changes are in [drafts.ts](/Users/rabah/projects/anygym-codex-build/src/lib/drafts.ts), the set-table files, [rowLog.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/rowLog.ts), [rowReceipts.ts](/Users/rabah/projects/anygym-codex-build/src/screens/workout/rowReceipts.ts), their tests, and [foundation-2.2e.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/foundation-2.2e.spec.ts).

Verification:

- `npx vitest run`: 5,496 passed, 94 expected failures, 2 skipped.
- `npm run build`: passed.
- Requested phone specs: 101 passed and 2 foundation speed tests failed; both failed cases passed on rerun across the phone profiles, with 14 passes.

A–C remain unfinished, including restoration of the different-payload stale-draft test and the duplicate-screen Playwright coverage. In particular, I did not establish a safe way to prove supersession across diverging tabs or implement durable deletion markers. The passing checks therefore do **not** establish that the requested saving fixes are complete. No commit was made.