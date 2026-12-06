STATUS: HANDLED Dec 6: reviewed by Claude (reports/codex/review-batch-1206.md), NOT merged yet; waits for Grok's review and, where noted, a fresh suite: 
# Codex backup build of PLAN item TF1-plans
Branch: codex-build-TF1-plans-1202-1945 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-plans-1202-1945
Changes:  8 files changed, 28 insertions(+), 20 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  472 passed | 1 skipped (473);Tests  5676 passed | 121 expected fail | 2 skipped (5799);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6659 tests: 173 failed, 661 skipped, 5825 passed (1.1h) (68 min) Rerun of the 173 failed: 23 passed on a second try (flaky), 150 fail again Of the 150: 139 fail the same way before this change (codex-build-TF1-plans-1202-1945^ at 7ad63d41), 11 are NEW Of the 11 new: 4 also fail at least once in 5 runs before this change (flaky there too), 7 are NEW for real RESULT: FAIL (7 new Playwright failures) 
Tests: FAIL (7 new Playwright failures)
New failures:
  320 floor|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
  Galaxy compact|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
  Pixel 7|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
  Small Android|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
  iPhone 15|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
  iPhone 17 Pro Max|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
  iPhone SE|tests/codex-tfa-saved-generated-plan.spec.ts|a saved generated plan remains selectable after choosing a curated plan @matrix
Finished Dec 02 23:31, 125 min in all

## Codex notes
Implemented the two rotation fixes. The full Vitest suite passes with two workers, and the build passes. The saved-plan screen remains unresolved because the phone helper’s result conflicts with the code.

- [Fixed-plan proof](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tfa-fixed-plan-pass.test.ts): [finishPlan.ts:52](/Users/rabah/projects/anygym-codex-build/src/lib/finishPlan.ts:52) keeps unfinished days in the pass. **Pass.**
- [Partial-rebuild proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-plan-partial-rebuild.test.ts): [carry.ts:55](/Users/rabah/projects/anygym-codex-build/src/lib/plan/carry.ts:55) keeps an advanced partial day out of the current queue. **Pass.**
- [Volume-comparison proof](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-plan-volume-comparison.test.ts): already fixed by R7 in [vsLast.ts:29](/Users/rabah/projects/anygym-codex-build/src/lib/vsLast.ts:29); no app change. **Pass.**
- [Saved-generated-plan proof](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-saved-generated-plan.spec.ts): no app change. The phone helper twice listed no failures but supplied no pass count or diagnostics; [PlansScreen.tsx:26](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx:26) still appears to show the generated plan only while active. **Uncertain; needs investigation.**

The change also updates existing plan-position and rollback test setup for the corrected pass rule. Focused tests passed: 37 tests. `npm run build` passed. The full `npx vitest run --maxWorkers=2` passed: 472 files, 5,676 tests, with 121 expected failures and two skipped tests. Earlier default-concurrency runs hit unrelated timeouts.

No commit was made. The saved-plan issue and its phone verification are unfinished.
## Fix round (Dec 03 08:09),  1 file changed, 8 insertions(+), 7 deletions(-)
- **All seven phone-profile failures:** Updated [PlansScreen.tsx](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx) to keep saved generated plans visible and selectable after choosing a curated plan.
- **Verification:** All seven requested phone tests passed. The production build passed.
### Full suite after the fix
Vitest: Test Files  472 passed | 1 skipped (473);Tests  5676 passed | 121 expected fail | 2 skipped (5799);
Playwright: 6659 tests: 186 failed, 661 skipped, 5812 passed (1.4h) (83 min)
Rerun of the 186 failed: 58 passed on a second try (flaky), 128 fail again
Of the 128: 125 fail the same way before this change (7ad63d411e506eb71f64bb4b59100e11412fc873 at 7ad63d41), 3 are NEW
Of the 3 new: 3 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real
RESULT: PASS (no new failures)
Finished Dec 03 08:09, 137 min in all
