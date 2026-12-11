# Codex audit audit-commits-20261211-9 (Dec 11 18:02, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `e1514072`, [src/lib/import/importPlan.ts:281](/Users/rabah/projects/anygym-codex-build2/src/lib/import/importPlan.ts:281).** An old hash can match two different source exercises, but the code assigns it to the first non-skipped one without checking which exercise was saved. For example, if an earlier import skipped cable rows and saved machine rows, reimporting both can mark cable rows as already imported and save machine rows a second time. The cable-row history is lost and the machine-row history is duplicated. Match the old hash against the saved session’s exercise identity where possible; if it remains ambiguous, ask the user which entry was previously imported. Add a regression test for that skip-and-reimport sequence.

2. **MINOR — STILL OPEN — commit `e2cc488e`, [src/screens/quick/useReview.ts:38](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:38).** The finisher cleanup can leave an empty workout despite the remove guard. Start with one ordinary exercise and enable the two-move finisher. Remove the ordinary exercise, then remove one finisher move. The effect removes the remaining finisher move too, leaving Start disabled. Check the list after finisher cleanup before accepting the removal, and keep at least one exercise. Add a test for this sequence.

3. **MINOR — STILL OPEN — touched files exceed CLAUDE.md’s 400-line limit.** The rule requires splitting a file over 400 lines when it is next touched. These changes left the files over the limit:

   - `058844b0`: [PlateDiagram.module.css:220](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:220), 542 lines; [Import.module.css:36](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:36), 541 lines.
   - `bba06a91`: [curate-3.5f.spec.ts:77](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:77), 567 lines.
   - `f3cf8c63`: [intake-3.3.spec.ts:621](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:621), 1,166 lines.
   - `df73d5e1`: [layout-m19d.spec.ts:174](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:174), 460 lines.
   - `792fc5de`: [motion-3.5w.spec.ts:485](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:485), 657 lines.
   - `0d7f38ae`: [polish-2.2d.spec.ts:518](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:518), 548 lines.
   - `c8992e48`: [quick-3.5a.spec.ts:413](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:413), 663 lines.
   - `77b09e24`: [quick-gestures-q4.spec.ts:235](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:235), 406 lines.

   Split each by its existing responsibilities or test groups, preserving behavior and coverage.