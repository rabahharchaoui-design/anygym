STATUS: HANDLED by Claude Dec 10: APPROVED tests only, merged into s4-run Dec 10
# Codex tests job tfa-audit-audit-screen-review-20261207-182836 on codex-build-tfa-audit-audit-screen-review-20261207-182836-1210-1830 ( 1 file changed, 52 insertions(+))

Added [tests/codex-tfa-review-grid-reload.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-review-grid-reload.spec.ts:8) for the uncovered MAJOR finding.

- **Finding 1 — pending decisions disappear:** No new test. The existing [candidate-decisions test](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-review.spec.ts:43) covers it. I did not rerun that test, so I cannot report its current failure message.
- **Finding 2 — grid marks lost during a pending save:** The new test marks a tile Wrong, holds the approval transaction open, and reloads. On all seven phone profiles, the diagnostic run failed at the intended assertion: expected `data-mark="wrong"`; the attribute was absent and the tile appeared Approved. With the named expected-failure marker restored, the runner reported seven passes.
- **Finding 3 — final exercise loses reason buttons:** No new test. The existing [final-exercise test](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-review.spec.ts:73) covers it. I did not rerun it, so I cannot report its current failure message.

No unit tests were added, so there were none to run with Vitest. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-review-grid-reload.spec.ts
  7 passed (1.5m)

Failures (first lines of each):
