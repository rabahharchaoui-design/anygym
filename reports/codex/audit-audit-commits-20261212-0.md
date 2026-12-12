# Codex audit audit-commits-20261212-0 (Dec 12 00:28, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `e1514072`, [src/lib/import/anygymImportV1.ts:181](/Users/rabah/projects/anygym-codex-build2/src/lib/import/anygymImportV1.ts:181)**  
   The new import hash cannot recognize the hash written by the immediately preceding version. For example, a person who imported a workout with commit `06f377f3` and imports the same file again after `e1514072` gets another copy of the workout and its sets. The current check accepts the new hash and an older legacy hash, but neither matches the hash from `06f377f3`. Compute and check that intermediate hash as well, with a test that imports a file using the old version’s hash and then reimports it using the new parser.

2. **MINOR — STILL OPEN — commit `058844b0`, [src/components/load/PlateDiagram.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:401) and [src/screens/settings/Import.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:401)**  
   Both files were touched while already over 400 lines and remain over the limit: 542 and 541 lines. CLAUDE.md requires splitting an over-400-line file when it is next touched. Split each stylesheet by responsibility without changing its behavior.

3. **MINOR — STILL OPEN — test files over 400 lines**  
   These commits touched test files that remain over the same 400-line limit. For example, `f3cf8c63` touched `intake-3.3.spec.ts`, which is now 1,166 lines. Split the tests into smaller files by journey or behavior, keeping their existing assertions:

   - `bba06a91`: [tests/curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401), [tests/verify-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:401)
   - `f3cf8c63`: [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401)
   - `df73d5e1`: [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401)
   - `792fc5de`: [tests/motion-3.5w.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:401)
   - `0d7f38ae`: [tests/polish-2.2d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:401)
   - `04f520ac`: [tests/quick-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:401)
   - `77b09e24`: [tests/quick-gestures-q4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:401)
   - `636e47ee`: [tests/verify-3.4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:401)
   - `a762a0f6`: [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401)