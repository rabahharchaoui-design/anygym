STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-decisions2
Branch: codex-build-TF1-decisions2-1222-1653 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-decisions2-1222-1653
Changes:  18 files changed, 206 insertions(+), 37 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  629 passed | 1 skipped (630);Tests  6765 passed | 96 expected fail | 2 skipped (6863);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 8561 tests: 12 failed, 1059 skipped, 7490 passed (1.2h) (72 min) Rerun of the 12 failed: 6 passed on a second try (flaky), 6 fail again Of the 6: 4 fail the same way before this change (codex-build-TF1-decisions2-1222-1653^ at 9009dff4), 2 are NEW Of the 2 new: 1 also fail at least once in 5 runs before this change (flaky there too), 1 are NEW for real RESULT: FAIL (1 new Playwright failures) 
Tests: FAIL (1 new Playwright failures)
New failures:
  iPhone SE|tests/verify-3.5v.spec.ts|verify core: decisions from before, byte compat export builder, double tap, offline, reload mid-flow
Finished Dec 22 20:59, 79 min in all

## Codex notes
Built decisions 8, 9 and 13 on the requested branch. No commit was made.

- **Saved generated plans:** [codex-tfa-saved-generated-plan.spec.ts](/Users/rabah/projects/anygym-codex-build/tests/codex-tfa-saved-generated-plan.spec.ts) — the [Plan screen](/Users/rabah/projects/anygym-codex-build/src/screens/plans/PlansScreen.tsx:31) lists saved generated plans after a curated pick; passed.
- **New lifters:** [codex-tfa-beginner-plan.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/codex-tfa-beginner-plan.test.ts) — [plan selection](/Users/rabah/projects/anygym-codex-build/src/lib/intake/planPick.ts:26) limits recommendations to beginner plans; passed.
- **Active gym and place:** [codex-tf1-decisions2.test.ts](/Users/rabah/projects/anygym-codex-build/src/db/__tests__/codex-tf1-decisions2.test.ts) — [redo answers](/Users/rabah/projects/anygym-codex-build/src/db/intake.ts:204) use the active gym’s known place and equipment; passed. Older ambiguous no-equipment gyms have no inferred place.
- **Stale redo drafts:** [redoDraft.test.ts](/Users/rabah/projects/anygym-codex-build/src/lib/intake/__tests__/redoDraft.test.ts) — [draft restoration](/Users/rabah/projects/anygym-codex-build/src/lib/intake/redoDraft.ts:18) refreshes gym answers when the gym differs or the old draft has no gym identity; passed.

The change also updates the saved-plan registry, gym place storage, intake screen, and associated unit and phone specs.

Final verification: **629 Vitest files passed**, with one skipped; `npm run build` passed; and the broader phone suite passed **731 tests**, with 68 skipped. An earlier phone run had three failures that all passed on focused retry. A concurrent Vitest run had eight timeouts; the final two-worker full rerun passed.
## Fix round (Dec 22 23:51)
Codex made no changes. Left for Claude's review.
