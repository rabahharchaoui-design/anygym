STATUS: HANDLED by Claude Dec 10: APPROVED tests only, merged into s4-run Dec 10
# Codex tests job tfa-audit-audit-screen-quick-20261207-35268 on codex-build-tfa-audit-audit-screen-quick-20261207-35268-1210-1822 ( 1 file changed, 43 insertions(+))

Added [codex-tfa-quick-hide-save.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-quick-hide-save.spec.ts:1) for finding 3. It rejects the permanent-hide write, checks that the failure is reported, and specifies a successful retry.

- **Finding 1 — builder search:** No new test. [The existing test](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-builder-search.spec.ts:9) covers preservation of the exercise and duration.
- **Finding 2 — hidden exercise offered again:** No new test. The unmerged branch `codex-build-tfa-audit-audit-screen-quick-20261129-1130-1026` already contains a test for reopening an idea after hiding its exercise.
- **Finding 3 — failed hide save:** The new test is marked `test.fail()`. With the marker temporarily removed, all seven phone profiles failed because the error message was absent: `expect(locator).toBeVisible() failed` for the failure-message locator. The rejected write and unsaved preference were confirmed before that assertion. The retry portion cannot execute until the failure is surfaced.

With the expected-failure marker in place, the phone runner reported **7 passed**. No unit tests were added. No files were committed.
## Checks
Phone tests run by the helper: tests/codex-tfa-quick-hide-save.spec.ts
  7 passed (1.6m)

Failures (first lines of each):
