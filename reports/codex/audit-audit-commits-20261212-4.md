# Codex audit audit-commits-20261212-4 (Dec 12 08:13, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `b89f93aa`, [src/screens/quick/useDeck.ts:222](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:222).** Undo restores the entire workout as it was before Remove, discarding subsequent choices. For example, remove exercise A, swap exercise B, then tap Undo: A returns, but B’s swap is lost. Restore only the removed exercise into the current state, preserving later changes. The regression test in [tests/codex-tfa-quick-remove-swap-undo.spec.ts:7](/Users/rabah/projects/anygym-codex-build2/tests/codex-tfa-quick-remove-swap-undo.spec.ts:7) already demonstrates this; make it pass and remove `test.fail()`.

2. **MAJOR — STILL OPEN — commit `e2cc488e`, [src/screens/quick/useReview.ts:38](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:38).** Turning off a broken abs finisher can leave the workout empty. For example, reduce the list to one exercise, add the two-exercise finisher, remove the original exercise, then remove one finisher exercise. The effect removes the remaining finisher exercise too; Start then silently does nothing. Keep at least one exercise when removing the rest of a finisher, and add a test for that sequence.

3. **MINOR — STILL OPEN — files over 400 lines.** CLAUDE.md requires splitting a file over 400 lines when it is next touched. These files were touched by the named commits and still exceed the limit on `s4-run`; line 401 is a concrete example in each. Split each test file into focused files without changing its coverage.

   - `bba06a91`: [tests/curate-3.5f.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:401) — 567 lines.
   - `f3cf8c63`: [tests/intake-3.3.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:401) — 1,166 lines.
   - `df73d5e1`: [tests/layout-m19d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:401) — 460 lines.
   - `0d7f38ae`: [tests/polish-2.2d.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:401) — 548 lines.
   - `04f520ac`: [tests/quick-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:401) — 674 lines.
   - `77b09e24`: [tests/quick-gestures-q4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:401) — 406 lines.
   - `636e47ee`: [tests/verify-3.4.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:401) — 534 lines.
   - `bba06a91`: [tests/verify-3.5a.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:401) — 592 lines.
   - `a762a0f6`: [tests/verify-4.2.spec.ts:401](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:401) — 453 lines.