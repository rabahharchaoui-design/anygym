# Codex audit audit-commits-20261211-7 (Dec 11 17:36, read only, from s4-run)

1. **MINOR — STILL OPEN — Quick workout can become empty.** Commit `c40cc762`, [useReview.ts](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:38). Turn on the abs finisher, remove every original exercise, then remove one of the two finisher moves. The effect also removes the other finisher move, leaving an empty workout and a disabled Start button. Turning the finisher off in the same state also empties the list at [useReview.ts:56](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:56). Prevent either action from removing the last exercise, and add tests for both paths.

2. **MINOR — STILL OPEN — Changed files exceed the 400-line limit.** `CLAUDE.md` requires a file over 400 lines to be split when next touched. For example, commit `058844b0` changed [PlateDiagram.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:401) and [Import.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:401); they have 542 and 541 lines. Split them without changing behavior. The same rule applies to these changed tests:

   - `bba06a91`: [curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401), [verify-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:401)
   - `f3cf8c63`: [intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401)
   - `df73d5e1`: [layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401)
   - `792fc5de`: [motion-3.5w.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:401)
   - `0d7f38ae`: [polish-2.2d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:401)
   - `c8992e48`: [quick-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:401)
   - `77b09e24`: [quick-gestures-q4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:401)
   - `636e47ee`: [verify-3.4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:401)
   - `a762a0f6`: [verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401)

The review window spans 290 changed app and test files. I checked the data-changing paths and file sizes, but did not complete a line-by-line review of every patch.