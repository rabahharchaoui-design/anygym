STATUS: HANDLED Dec 1: reviewed by Claude, APPROVED and merged into s4-run (tests only); the next ship suite covers it before master. vertical edge gesture taps the button under the release point and the strip blocks vertical pan (EdgeSwipe.tsx onUp; EdgeSwipe.module.css:8). Real.
# Codex tests job tfa-audit-audit-theme-touch-targets-and-gestures-202 on codex-build-tfa-audit-audit-theme-touch-targets-and-gestures-202-1130-1530 ( 1 file changed, 37 insertions(+))

Added [tests/codex-tfa-edge-vertical.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-edge-vertical.spec.ts) for **finding 1**, the report’s only major finding.

- The vertical gesture test checks that the button under the release point is not activated. With the expected-failure marker temporarily removed, it failed because the probe had `data-activated="yes"`.
- The panning check failed because the strip’s computed `touch-action` was `"none"`.

Both tests are marked as expected failures. The phone runner reported 14 expected failures across seven profiles; the diagnostic run confirmed the same two assertion failures on each profile. The gesture test uses pointer input, and the panning check inspects CSS, so neither verifies native iPhone touch scrolling end to end. No unit tests were added, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-edge-vertical.spec.ts
  14 passed (1.1m)

Failures (first lines of each):
