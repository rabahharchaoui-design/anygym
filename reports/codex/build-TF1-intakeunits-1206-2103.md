STATUS: FAILED (not handed over: its full suite does not pass after the fix round)
# Codex backup build of PLAN item TF1-intakeunits
Branch: codex-build-TF1-intakeunits-1206-2103 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-intakeunits-1206-2103
Changes:  7 files changed, 78 insertions(+), 23 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  492 passed | 1 skipped (493);Tests  5789 passed | 123 expected fail | 2 skipped (5914);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 6847 tests: 62 failed, 689 skipped, 6096 passed (1.4h) (83 min) Rerun of the 62 failed: 34 passed on a second try (flaky), 28 fail again Of the 28: 21 fail the same way before this change (codex-build-TF1-intakeunits-1206-2103^ at e98ef0cf), 7 are NEW Of the 7 new: 5 also fail at least once in 5 runs before this change (flaky there too), 2 are NEW for real RESULT: FAIL (2 new Playwright failures) 
Tests: FAIL (2 new Playwright failures)
New failures:
  Galaxy compact|tests/import-3.2.spec.ts|3.2 import: catalog mapping › match lines, honest unmapped names, change and keep as name, mapping written with every set @matrix
  Small Android|tests/verify-3.9.spec.ts|V1 Settings Gyms: list, exact hotel preset, rename, make active, equipment, delete + Undo identical, blocked deletes @matrix
Finished Dec 07 04:40, 148 min in all

## Codex notes
The unit-toggle fixes are implemented, but **this build is not ready for handoff**: the full Vitest suite and phone checks remain unverified.

- **Bodyweight:** [unit test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/intake-units-tf1.test.ts:5); [fix](/Users/rabah/projects/anygym-codex-build/src/screens/intake/AboutSteps.tsx:84) preserves the entered value and uses a [display conversion helper](/Users/rabah/projects/anygym-codex-build/src/lib/load/body.ts:24). The focused test passes. The bodyweight screen is currently hidden by the funnel, so its requested phone interaction remains untested.
- **Height:** [unit test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/intake-units-tf1.test.ts:13) and [phone spec](/Users/rabah/projects/anygym-codex-build/tests/intake-units-tf1.spec.ts:5); [fix](/Users/rabah/projects/anygym-codex-build/src/screens/intake/AboutSteps.tsx:115) preserves the entry and expands the [centimeter range](/Users/rabah/projects/anygym-codex-build/src/lib/intake/sanitize.ts:19) to 91–241 so it covers every offered feet-and-inches value. The unit test passes; the phone result is unverified.

The focused intake and load run passed **98 tests**, and `npm run build` passed. Three full-suite attempts encountered timeouts in unrelated plan-generation tests and were stopped; none completed. Three phone-helper requests returned a failure heading without errors or pass counts. The request and result files were removed as instructed.

Changes also include the load export, picker bounds, and the existing ruler test’s updated upper bound. No commit was made.
## Fix round (Dec 11 08:27)
Codex made no changes. Left for Claude's review.
