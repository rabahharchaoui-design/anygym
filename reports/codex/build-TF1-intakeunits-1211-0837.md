STATUS: TESTING (fix round queued; Claude: skip this item until it says NEW)
# Codex backup build of PLAN item TF1-intakeunits
Branch: codex-build-TF1-intakeunits-1211-0837 (based on s4-run). Review like any builder output, then merge with: git merge --no-ff --no-edit codex-build-TF1-intakeunits-1211-0837
Changes:  7 files changed, 83 insertions(+), 19 deletions(-)
Vitest (whole suite in Codex's copy): Test Files  540 passed | 1 skipped (541);Tests  6139 passed | 113 expected fail | 2 skipped (6254);
Build: build passed
Playwright (whole suite, port 4176, every phone): Playwright: 7673 tests: 37 failed, 904 skipped, 6732 passed (1.4h) (85 min) Rerun of the 37 failed: 16 passed on a second try (flaky), 21 fail again Of the 21: 18 fail the same way before this change (codex-build-TF1-intakeunits-1211-0837^ at d70abadc), 3 are NEW Of the 3 new: 0 also fail at least once in 5 runs before this change (flaky there too), 3 are NEW for real RESULT: FAIL (3 new Playwright failures) 
Tests: FAIL (3 new Playwright failures)
New failures:
  iPhone 15|tests/import-3.2.spec.ts|3.2 import: catalog mapping › match lines, honest unmapped names, change and keep as name, mapping written with every set @matrix
  iPhone 17 Pro Max|tests/codex-se-late-row-offline-undo.spec.ts|offline: Finish Undo after edit and delete Undo permits another log and preserves both sets through a second Finish
  iPhone SE|tests/art-3.6h.spec.ts|3.6h art pack › effects: each one runs with p90 under 20 ms
Finished Dec 11 12:44, 118 min in all

## Codex notes
The unit-toggle fixes are implemented, but **the build is not ready for handoff**: the full Vitest suite failed and phone verification remains inconclusive.

- **Bodyweight:** [proof test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/intake-units-tf1.test.ts:6); [fix](/Users/rabah/projects/anygym-codex-build/src/screens/intake/AboutSteps.tsx:82) preserves the entered measurement and converts only for display. Focused tests pass.
- **Height:** [proof test](/Users/rabah/projects/anygym-codex-build/src/lib/__tests__/intake-units-tf1.test.ts:16) and [phone spec](/Users/rabah/projects/anygym-codex-build/tests/intake-units-tf1.spec.ts:5); [fix](/Users/rabah/projects/anygym-codex-build/src/screens/intake/AboutSteps.tsx:113) preserves the entry and extends the cm wheel to 91–241 cm so it covers every offered feet-and-inches value. Unit tests pass; the phone spec is unverified.

Changed files comprise the intake screen, measurement helper and export, picker bounds, the existing ruler test, and the two new test files. The final `npm run build` passed. The focused intake tests passed, but the full Vitest run had eight plan-generation timeouts, one performance failure that passed in isolation, and one ruler failure caused by the run reading files during the bound update; the updated ruler tests passed separately. Retries encountered further plan-generation timeouts.

The phone helper returned an empty failure report on all three attempts. The requested bodyweight saved-profile interaction also remains untested because that screen is hidden by the current funnel. No commit was made.