STATUS: HANDLED Dec 2: reviewed by Claude, not merged, FIX FIRST: Bug real (EdgeSwipe.tsx onMove place() moves both layers whatever the motion setting); replace waitForTimeout(400) with navIdle or a poll before merge.
# Codex tests job tfa-audit-audit-theme-reduce-motion-20261201-42961 on codex-build-tfa-audit-audit-theme-reduce-motion-20261201-42961-1201-0321 ( 1 file changed, 31 insertions(+))

Added [codex-tfa-reduced-edge-swipe.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-reduced-edge-swipe.spec.ts) for **finding 1**, the report’s only MAJOR finding. It checks that both screens stay still during a reduced-motion edge swipe and that the swipe still navigates back.

The unmarked test reproduced the finding on all seven phone profiles. On iPhone 15, it reported:

> pushed screen stays still during drag  
> Expected: `none`  
> Received: `matrix(1, 0, 0, 1, 200, 0)`

The test is marked `test.fail`; the final phone run passed on all seven profiles as expected. Findings 2 and 3 are MINOR and outside this job. No unit tests were added, so there were none to run with Vitest. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-reduced-edge-swipe.spec.ts
  7 passed (1.0m)

Failures (first lines of each):
