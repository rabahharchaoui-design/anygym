# Codex audit audit-commits-20261130-8 (Nov 30 16:55, read only, from s4-run)

1. **MINOR — STILL OPEN — Files over 400 lines.** Commit `46667fcf` added or changed these test files without splitting them, contrary to CLAUDE.md’s rule to split a file over 400 lines when next touched:

   - [tests/finish-m18b.spec.ts:400](/Users/rabah/projects/anygym-codex-build2/tests/finish-m18b.spec.ts:400): 437 lines.
   - [tests/foundation-2.2e.spec.ts:368](/Users/rabah/projects/anygym-codex-build2/tests/foundation-2.2e.spec.ts:368): 783 lines.
   - [tests/gate-s1.spec.ts:270](/Users/rabah/projects/anygym-codex-build2/tests/gate-s1.spec.ts:270): 514 lines.
   - [tests/verify-1.7c.spec.ts:235](/Users/rabah/projects/anygym-codex-build2/tests/verify-1.7c.spec.ts:235): 722 lines.
   - [tests/verify-3.8b.spec.ts:507](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.8b.spec.ts:507): 651 lines.
   - [tests/workout.spec.ts:153](/Users/rabah/projects/anygym-codex-build2/tests/workout.spec.ts:153): 403 lines.

   **Fix:** Split each file by test subject, preserving its existing tests and behavior.

I found no other substantiated findings in the reviewed app code and tests. I did not run the tests because this was a read-only review.