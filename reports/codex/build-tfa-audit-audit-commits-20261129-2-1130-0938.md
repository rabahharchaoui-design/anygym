STATUS: HANDLED Dec 1: reviewed by Claude, REJECTED: M17 unpins the exercise name at 320 on purpose (usePinFits.ts:15-19; m17.spec.ts asserts no data-pin at 320 big text); same flow as #40. Ask G before pinning it again.
# Codex tests job tfa-audit-audit-commits-20261129-2 on codex-build-tfa-audit-audit-commits-20261129-2-1130-0938 ( 1 file changed, 35 insertions(+))

Added [codex-tfa-workout-title.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-workout-title.spec.ts) for the report’s only MAJOR finding.

**Finding 1 is reproduced:** at 320 points, after scrolling the current set into view, the exercise name is partly offscreen at both normal and 130% text. The diagnostic failure was `expect(locator).toBeInViewport() failed`; on iPhone 15, the title’s visible ratio was about 0.61 at normal text and 0.40 at 130%.

Both cases are marked as named expected failures. The final phone-matrix run reported **14 passed**, with the expected failures recognized across the iPhone and Android profiles. No unit test was added because this finding requires a rendered phone layout. No commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-workout-title.spec.ts
  14 passed (1.5m)

Failures (first lines of each):
