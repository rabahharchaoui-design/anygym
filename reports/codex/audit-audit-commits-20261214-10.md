# Codex audit audit-commits-20261214-10 (Dec 14 20:18, read only, from s4-run)

1. **MINOR — STILL OPEN — commit `bbad6bf2` — [tests/codex-tfa-builder-active-tab.spec.ts:10](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-builder-active-tab.spec.ts:10).** `test.fail()` treats any failure as the expected result. For example, if the builder stops opening, the test passes without reaching the check that the selected exercise and minutes survive a workout started in another tab. Fix the underlying conflict bug, remove `test.fail()`, and require the preservation assertions to pass.

2. **MINOR — STILL OPEN — commit `f0270bdd` — [src/db/__tests__/codex-tfa-intermediate-import-hash.test.ts:14](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/codex-tfa-intermediate-import-hash.test.ts:14).** `it.fails()` also accepts a failure anywhere in the test. For example, a parsing or database setup error makes it pass without checking whether reimport duplicates a workout. Fix recognition of the old hash, remove `.fails`, and require the before-and-after database comparison to pass.

Review was read-only; I did not run tests because the test harness writes files.