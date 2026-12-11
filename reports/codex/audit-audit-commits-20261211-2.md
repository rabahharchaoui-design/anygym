# Codex audit audit-commits-20261211-2 (Dec 11 08:07, read only, from s4-run)

1. **MAJOR — STILL OPEN — `5c7386cc`, [src/hooks/runEngine.ts:266](/Users/rabah/projects/anygym-codex-build2/src/hooks/runEngine.ts:266).** An older restore read can clear the error from a newer read. For example, the first read times out, the user taps Try again, and the first read then returns no run while the retry is still pending. It sets `readFailed` to false; because `ready` is already true, Start can then create a run before the retry discovers a saved one. Check the restore generation before applying **any** result, including the empty result, and prevent Start while the current retry is pending. Add a test with two controlled reads that resolve in this order.

2. **MAJOR — STILL OPEN — `bf2f2545`, [src/screens/quick/useDeck.ts:222](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:222).** If hiding exercise A fails, the app restores A and offers Try again. If the user moves to exercise B before tapping Try again, the retry calls the current `never` handler and hides B instead of A. Retry the original save using A’s captured ID and only reapply A’s deck change when it is still appropriate. Add a test that fails A’s save, advances to B, and taps Try again; B must remain visible and A must be the saved hidden exercise.

3. **MINOR — STILL OPEN — `058844b0`, [src/components/load/PlateDiagram.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:401) and [src/screens/settings/Import.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:401).** These touched files are 542 and 541 lines respectively. CLAUDE.md requires a file over 400 lines to be split when next touched. Split each stylesheet by responsibility without changing behavior.

4. **MINOR — STILL OPEN — touched test files exceed 400 lines.** CLAUDE.md’s file-size rule also applies to these files:

   - `ac8cc30f`: [tests/curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401), 566 lines.
   - `857beb4e`: [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401), 1,163 lines.
   - `d16fad31`: [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401), 449 lines, and [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401), 435 lines.
   - `792fc5de`: [tests/motion-3.5w.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:401), 657 lines.
   - `7afdea93`: [tests/verify-3.8.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.8.spec.ts:401), 566 lines.
   - `5246aaba`: [tests/verify-3.9.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:401), 407 lines.

   Split them into focused spec files while retaining their assertions.