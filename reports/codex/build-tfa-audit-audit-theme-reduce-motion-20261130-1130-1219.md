STATUS: HANDLED Dec 1: reviewed by Claude, not merged, FIX FIRST: bug real (TabBar.tsx:23,48-51 reads reduced motion once). Replace waitForTimeout(400) and waitForTimeout(900) with polls or navIdle before merge.
# Codex tests job tfa-audit-audit-theme-reduce-motion-20261130 on codex-build-tfa-audit-audit-theme-reduce-motion-20261130-1130-1219 ( 1 file changed, 40 insertions(+))

Added [codex-tfa-live-tab-motion.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-live-tab-motion.spec.ts:5) for **finding 1**, the report’s only major finding. It checks that the tab indicator jumps without sliding when Reduce Motion is enabled after the app opens.

The phone runner confirmed the finding on all seven profiles. On iPhone 15, the assertion reported: “indicator must jump from 46.2 to 274.4 without sliding,” with intermediate positions including 62.4, 88.9 and 122.3. The test is marked as an expected failure; with that marker, all seven profiles passed.

No unit tests were added, so there were none to run with Vitest. Findings 2 and 3 are minor and were outside this job. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-live-tab-motion.spec.ts
  7 passed (50.3s)

Failures (first lines of each):
