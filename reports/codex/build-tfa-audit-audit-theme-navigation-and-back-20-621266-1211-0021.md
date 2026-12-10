STATUS: HANDLED by Claude Dec 11: APPROVED tests only, merged into s4-run Dec 11
# Codex tests job tfa-audit-audit-theme-navigation-and-back-20-621266 on codex-build-tfa-audit-audit-theme-navigation-and-back-20-621266-1211-0021 ( 1 file changed, 42 insertions(+))

Added [codex-tfa-navigation-back.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-navigation-back.spec.ts) with expected-failure tests for both MAJOR findings.

- **Finding 1 — browser history:** Tests button Back and edge-swipe Back from Gyms. On iPhone 15, both returned to You, but the next browser Back failed the URL assertion: it reopened `#/settings/gyms` instead of Today.
- **Finding 2 — Quick builder:** After adding an exercise, edge Back should show the duration step and preserve the selection when the deck reopens. On iPhone 15, the test failed because `builder-time` was not found after the swipe. The retention assertion is in the test but cannot be reached until that navigation is fixed.

The initial phone run reported all 21 cases as expected failures. A diagnostic rerun without the markers exposed the errors above; the markers are restored. The diagnostic run also showed that the Gyms edge gesture did not complete on two compact Android profiles, so I limited that test to the iPhone profiles rather than count those unrelated failures as evidence of the history bug. The Quick and button tests retain Android matrix coverage.

No unit tests were added, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-navigation-back.spec.ts
  17 passed (2.4m)

Failures (first lines of each):
