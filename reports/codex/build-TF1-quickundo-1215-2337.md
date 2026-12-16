STATUS: HANDLED by Claude Dec 16: NOT MERGED, see reports/codex/review-batch-1216.md (already fixed on s4-run by 8969f843; the budget change bug is rebuilt in job TF1-carryover).
# Codex backup build of PLAN item TF1-quickundo
Branch: codex-build-TF1-quickundo-1215-2337 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-quickundo-1215-2337
Changes:  8 files changed, 57 insertions(+), 17 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  589 passed | 1 skipped (590);Tests  6484 passed | 101 expected fail | 2 skipped (6587);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8200 tests: 43 failed, 1005 skipped, 7152 passed (1.4h) (87 min) Rerun of the 43 failed: 38 passed on a second try (flaky), 5 fail again Of the 5: 4 fail the same way before this change (codex-build-TF1-quickundo-1215-2337^ at 3f16c81b), 1 are NEW Of the 1 new: 1 also fail at least once in 5 runs before this change (flaky there too), 0 are NEW for real RESULT: PASS (no new failures) 
Tests: PASS (no new failures)

## Codex notes
The three TF1 fixes are implemented, and their proof tests pass on all seven phone profiles. **The change is not ready for handoff:** the broader phone suite still has a reproducible Quick review failure, and one large batch stopped at the helper’s 20-minute limit.

- [codex-tfa-hide-swap-undo.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-hide-swap-undo.spec.ts) — [useHide.ts:91](/Users/rabah/projects/anygym-codex-build/src/screens/quick/useHide.ts:91) preserves a later swap or removal when Undo clears the hide; **7 profiles passed**.
- [codex-tfa-builder-budget-change.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-builder-budget-change.spec.ts) — [BuilderDeck.tsx:27](/Users/rabah/projects/anygym-codex-build/src/screens/quick/builder/BuilderDeck.tsx:27) keeps picks and blocks Start and Search until they fit; **7 profiles passed**.
- [codex-tfa-builder-active-tab.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-builder-active-tab.spec.ts) — [QuickScreen.tsx:245](/Users/rabah/projects/anygym-codex-build/src/screens/quick/QuickScreen.tsx:245) retains the draft on conflict, with an atomic check in [quick.ts:186](/Users/rabah/projects/anygym-codex-build/src/db/quick.ts:186); **7 profiles passed**.

The full Vitest run passed with 6,484 tests, 101 existing expected failures and 2 skips. The added database conflict test passed separately, and `npm run build` passed.

The remaining failure is [quick-review-q5.spec.ts:194](/Users/rabah/projects/anygym-codex-build/tests/quick-review-q5.spec.ts:194): after clearing session storage and reloading, the test expects target rows but the prior deck reopens. It failed again on three iPhone profiles. Other reported Run, motion and asset failures passed on retry. No commit was made.