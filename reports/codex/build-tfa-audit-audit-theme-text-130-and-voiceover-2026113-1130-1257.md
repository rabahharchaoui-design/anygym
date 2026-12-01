STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: duplicate of #50 (over-specific button name regexes).
# Codex tests job tfa-audit-audit-theme-text-130-and-voiceover-2026113 on codex-build-tfa-audit-audit-theme-text-130-and-voiceover-2026113-1130-1257 ( 1 file changed, 34 insertions(+))

Added [codex-tfa-run-voiceover.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-run-voiceover.spec.ts) for the report’s sole MAJOR finding, **#1**. It has named expected-failure tests for click-only activation of both run controls:

- **End:** expects an accessible confirmation and then the run summary. Today it fails with `expect(locator).toBeVisible() failed`: the confirmation containing an End action is not found.
- **Unlock:** expects an accessible confirmation and then an unlocked screen. Today it fails with the same assertion: the confirmation containing an Unlock action is not found.

The phone helper confirmed both failures on all seven profiles, including iPhone 15 and Android. With `test.fail()` in place, it reported **14 expected failures as passed**. No unit tests were added, so there were none to run with Vitest. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-run-voiceover.spec.ts
  14 passed (1.3m)

Failures (first lines of each):
