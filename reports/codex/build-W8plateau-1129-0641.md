STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item W8plateau
Branch: codex-build-W8plateau-1129-0641 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-W8plateau-1129-0641
Changes:  2 files changed, 25 insertions(+), 4 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  433 passed | 1 skipped (434);Tests  5492 passed | 97 expected fail | 2 skipped (5591);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6190 tests: 112 failed, 557 skipped, 5521 passed (1.0h) (62 min) Rerun of the 112 failed: 7 passed on a second try (flaky), 105 fail again Of the 105: 101 fail the same way before this change (codex-build-W8plateau-1129-0641^ at 81b63281), 4 are NEW Of the 4 new: 2 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  Galaxy compact|tests/gate-3.5g.spec.ts|3.5g gate fixes › (12) the effort question is asked on the day list row only @matrix
  Galaxy compact|tests/motion-3.5w.spec.ts|round 2: past the intake › B2 closing a sheet: the app behind comes forward over about 200 ms, never in one frame @matrix
Finished Nov 29 08:28, 100 min in all

## Codex notes
Fixed the stack add-on plateau bug. The coach now compares complete saved resistance and uses the total in plateau explanations. Regression tests cover rising totals, equal totals with different pin and add-on splits, and plateau wording.

Changed [recovery.ts](/Users/rabah/projects/anygym-codex-build/src/lib/coach/recovery.ts) and [codex-recovery-resistance-math.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-recovery-resistance-math.test.ts).

Validation:

- `npx vitest run`: 5,492 passed, 97 expected failures, 2 skipped.
- `npm run build`: passed.
- Phone checks: 177 passed and one Galaxy compact set-row check failed on the first run. That check passed on rerun across all seven profiles.

No commit was made. The initial phone-test failure remains a possible intermittent issue in the set logging flow.
## Fix round (Nov 29 12:01),  1 file changed, 3 insertions(+), 3 deletions(-)
- **Sheet closing animation:** Changed the return curve in [Sheet.module.css](/Users/rabah/projects/anygym-codex-build/src/ui/Sheet.module.css) so the app moves forward evenly over 200 ms. The targeted phone rerun passed on every profile.
- **Effort question:** No change made. It passed on the first phone run but failed on Small Android on the rerun while logging the second set. The existing double-tap guard may be involved; I could not establish a safe fix without weakening that protection. This failure remains unresolved.
### Full suite after the fix
Vitest: Test Files  433 passed | 1 skipped (434);Tests  5492 passed | 97 expected fail | 2 skipped (5591);
Playwright: 6190 tests: 115 failed, 557 skipped, 5518 passed (1.0h) (62 min)
Rerun of the 115 failed: 11 passed on a second try (flaky), 104 fail again
Of the 104: 99 fail the same way before this change (81b632811aa914d8c3c079000d6168da53b8b978 at 81b63281), 5 are NEW
Of the 5 new: 3 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real
RESULT: FAIL (2 new Playwright failures)
New failures:
  320 floor|tests/verify-3.5e.spec.ts|deck UX: swipe left/right, Fix sheet, 48pt, 100% and 130%, offline, resume, export privacy @matrix
  iPhone SE|tests/verify-3.5e.spec.ts|deck UX: swipe left/right, Fix sheet, 48pt, 100% and 130%, offline, resume, export privacy @matrix
Finished Nov 29 12:01, 106 min in all
Still failing after the one fix round: left for Claude's review, no more Codex rounds.
