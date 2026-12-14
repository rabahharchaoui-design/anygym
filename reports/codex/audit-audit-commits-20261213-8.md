# Codex audit audit-commits-20261213-8 (Dec 13 16:02, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `f23e1058`, [src/lib/import/importPlan.ts:289](/Users/rabah/projects/anygym-codex-build2/src/lib/import/importPlan.ts:289).** A workout imported by the previous version can be duplicated after its set note changes. For example, import a set with the note “Slow” on the previous version, update the app, change the file’s note to “Controlled,” and import again. The stored hash includes “Slow,” while both hashes calculated from the updated file differ, so the workout is written again. Preserve enough identity information to recognize or safely hold these older imports when a note changes. Add a test that seeds the previous version’s hash, changes the note, and verifies that no duplicate is written.

2. **MAJOR — STILL OPEN — commit `59922ceb`, [src/lib/import/importPlan.ts:290](/Users/rabah/projects/anygym-codex-build2/src/lib/import/importPlan.ts:290).** Skipping an exercise removes it from the collision group before the app decides which old workout was imported. For example, if an old hash could represent either Cable row or Machine row, and the user skips Cable row, the remaining Machine row is marked “already imported” even if Cable row was the one previously saved. The new Machine row is then lost from the import. Include skipped entries when determining whether a legacy hash is ambiguous; hold the remaining candidate unless its identity is certain. Add a test with two colliding names, one skipped, and the old hash stored.

3. **MINOR — STILL OPEN — commits `e37da5d2`, `45c1f4da`, `6539fe9c`, `eed43ecb`, and `1b9aff5f`.** These commits touched test files that remain over CLAUDE.md’s 400-line limit:

   - [tests/fixtures.ts:153](/Users/rabah/projects/anygym-codex-build2/tests/fixtures.ts:153): 464 lines.
   - [tests/intake-3.3.spec.ts:977](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:977): 1,167 lines.
   - [tests/quick-3.5a.spec.ts:185](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:185): 674 lines.
   - [tests/quick-gestures-q4.spec.ts:7](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:7): 440 lines.
   - [tests/quick-motion-q6.spec.ts:96](/Users/rabah/projects/anygym-codex-build2/tests/quick-motion-q6.spec.ts:96): 428 lines.
   - [tests/verify-3.9.spec.ts:8](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:8): 412 lines.

   Split each file into focused files below 400 lines, preserving the existing tests and fixture behavior.