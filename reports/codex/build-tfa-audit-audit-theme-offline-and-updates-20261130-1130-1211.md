STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. unvisited Quick exercise has no photos offline after first load (useWarmPlanPhotos warms only the current plan). Real.
# Codex tests job tfa-audit-audit-theme-offline-and-updates-20261130 on codex-build-tfa-audit-audit-theme-offline-and-updates-20261130-1130-1211 ( 1 file changed, 24 insertions(+))

Created [codex-tfa-first-offline-demo.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-first-offline-demo.spec.ts:6).

- **Finding 1 — first offline workout photos:** Reproduced. The test opens an unvisited Quick workout exercise after the first load and expects both demo frames offline. With the expected-failure marker temporarily removed, all seven phone profiles failed with `Expected: 2; Received: 0` images. The marker is restored; the marked run passed on all seven profiles as expected failures.
- **Finding 2 — update activation removes old files:** No test written. The race is supported by the source trace in the report, but I could not reproduce it with two real service-worker releases, so I cannot provide a failure message for it.

No unit tests were written, so there were no new Vitest tests to run. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-first-offline-demo.spec.ts
  7 passed (1.2m)

Failures (first lines of each):
