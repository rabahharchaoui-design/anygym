STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: update-assets spec needs a dist build, starts its own HTTP server, waitForTimeout(500), 90 s; offline-quick-demo depends on one named exercise appearing in 12 deck cards and a 60 s cache poll. #29 covers the offline demo bug.
# Codex tests job tfa-audit-audit-theme-offline-and-updates-20261129 on codex-build-tfa-audit-audit-theme-offline-and-updates-20261129-1130-1155 ( 2 files changed, 122 insertions(+))

Added tests for both open MAJOR findings in the [audit report](/Users/rabah/projects/anygym-codex-build2/reports/codex/audit-audit-theme-offline-and-updates-20261129.md). Both are marked with named `test.fail` annotations.

- **Finding 1:** [codex-tfa-offline-quick-demo.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-offline-quick-demo.spec.ts) checks a Quick workout demo outside the generated plan after setup and the background photo save. Today it fails because the `Leverage_Iso_Row` image is absent: **“element(s) not found.”**
- **Finding 2:** [codex-tfa-update-assets.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-update-assets.spec.ts) exercises a controlled service-worker update with a changed lazy-screen filename and a workout started during activation. Today it fails because the old Gyms screen chunk cannot be fetched offline: **expected `true`, received `false`.**

With annotations temporarily removed, both failures reproduced at those assertions on all seven phone profiles. The final annotated run reported **14 passed**, representing the 14 expected failures. No unit tests were added, so there were no new Vitest tests to run. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-offline-quick-demo.spec.ts tests/codex-tfa-update-assets.spec.ts
  14 passed (1.4m)

Failures (first lines of each):
