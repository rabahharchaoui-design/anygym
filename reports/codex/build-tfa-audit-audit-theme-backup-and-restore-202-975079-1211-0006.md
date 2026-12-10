STATUS: HANDLED by Claude Dec 11: FIX FIRST (it demands a conflict dialog SPEC does not define; assert that Merge tells the person a differing workout was skipped, or hold for G) see review-batch-1211.md
# Codex tests job tfa-audit-audit-theme-backup-and-restore-202-975079 on codex-build-tfa-audit-audit-theme-backup-and-restore-202-975079-1211-0006 ( 1 file changed, 51 insertions(+))

Added [codex-tfa-import-merge-conflict.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-import-merge-conflict.spec.ts) for the report’s sole major finding: Merge should present the 8-rep and 10-rep versions of an imported workout for a choice. The test is marked as an expected failure.

**The failure is not verified yet.** The phone helper returned an empty failure list both with and without the expected-failure marker, so it supplied no assertion message and did not establish that the test reached the conflict check. I restored the marker and removed the request and result files.

No unit tests were added, and no commit was made.
## Checks
Phone tests run by the helper: tests/codex-tfa-import-merge-conflict.spec.ts

Failures (first lines of each):
