# Codex audit audit-commits-20261211-11 (Dec 11 22:02, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `b89f93aa` — [src/screens/quick/useDeck.ts:222](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:222).** Remove an exercise, then swap another card before tapping Undo. Undo restores the entire earlier deck, silently discarding the swap. Restore only the removed exercise into the current deck, preserving later changes; add a test for Remove → Swap → Undo.

2. **MINOR — STILL OPEN — commit `058844b0` — [src/components/load/PlateDiagram.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:401).** This touched file has 542 lines, over CLAUDE.md’s 400-line limit. Split it without changing behavior.

3. **MINOR — STILL OPEN — commit `058844b0` — [src/screens/settings/Import.module.css:401](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:401).** This touched file has 541 lines. Split it without changing behavior.

4. **MINOR — STILL OPEN — commit `bba06a91` — [tests/curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401).** This touched test file has 567 lines. Split it into smaller test files.

5. **MINOR — STILL OPEN — commit `f3cf8c63` — [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401).** This touched test file has 1,166 lines. Split it into smaller test files.

6. **MINOR — STILL OPEN — commit `df73d5e1` — [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401).** This touched test file has 460 lines. Split it into smaller test files.

7. **MINOR — STILL OPEN — commit `792fc5de` — [tests/motion-3.5w.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:401).** This touched test file has 657 lines. Split it into smaller test files.

8. **MINOR — STILL OPEN — commit `0d7f38ae` — [tests/polish-2.2d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:401).** This touched test file has 548 lines. Split it into smaller test files.

9. **MINOR — STILL OPEN — commit `c8992e48` — [tests/quick-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:401).** This touched test file has 663 lines. Split it into smaller test files.

10. **MINOR — STILL OPEN — commit `77b09e24` — [tests/quick-gestures-q4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:401).** This touched test file has 406 lines. Split it into smaller test files.

11. **MINOR — STILL OPEN — commit `636e47ee` — [tests/verify-3.4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:401).** This touched test file has 534 lines. Split it into smaller test files.

12. **MINOR — STILL OPEN — commit `bba06a91` — [tests/verify-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:401).** This touched test file has 592 lines. Split it into smaller test files.

13. **MINOR — STILL OPEN — commit `a762a0f6` — [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401).** This touched test file has 453 lines. Split it into smaller test files.