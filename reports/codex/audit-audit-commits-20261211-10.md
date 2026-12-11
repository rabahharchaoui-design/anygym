# Codex audit audit-commits-20261211-10 (Dec 11 20:02, read only, from s4-run)

1. **MINOR — STILL OPEN — `e2cc488e`, [src/screens/quick/useReview.ts:38](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:38) and [src/screens/quick/useReview.ts:56](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:56).** The abs finisher can leave a Quick workout empty, despite the rule that the last exercise stays. For example, turn on the finisher, remove every other exercise, then turn the finisher off. Both remaining exercises disappear and Start is disabled. Removing one of the two finisher exercises also removes the other through the effect. Prevent either action from leaving an empty list, and add a test for both paths.

2. **MINOR — STILL OPEN — files over 400 lines.** `CLAUDE.md` requires a file over 400 lines to be split when next touched. These commits touched files that remain over the limit at `s4-run`. For example, `f3cf8c63` changed the 1,166-line intake test without splitting it. Split each file into smaller files without changing behavior.

   - `058844b0`: [src/components/load/PlateDiagram.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:401), [src/screens/settings/Import.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:401)
   - `bba06a91`: [tests/curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401), [tests/verify-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:401)
   - `f3cf8c63`: [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401)
   - `df73d5e1`: [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401)
   - `792fc5de`: [tests/motion-3.5w.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:401)
   - `0d7f38ae`: [tests/polish-2.2d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:401)
   - `c8992e48`: [tests/quick-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:401)
   - `77b09e24`: [tests/quick-gestures-q4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:401)
   - `636e47ee`: [tests/verify-3.4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:401)
   - `a762a0f6`: [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401)

The window contains roughly 100 app and test commits. I did not complete a line-by-line review of every change, so this is not an exhaustive assessment.