# Codex audit audit-commits-20261212-5 (Dec 12 10:01, read only, from s4-run)

1. **MINOR — STILL OPEN — commit `e2cc488e`, [src/screens/quick/useReview.ts:38](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:38).** When a finisher move is removed, the other finisher move is removed too, but the deck index is only clamped to the new list length. For example, reorder both finisher moves before the current card, then remove one: removing the other shifts the current card up, while the index stays put. The deck skips that card or shows “Ready to go” early. Use `keepTop` when removing the remaining finisher moves. Add a test that reorders the finisher before the current card, removes one move, and checks that the same card remains on top.

2. **MINOR — STILL OPEN — files over 400 lines.** `CLAUDE.md` requires a file over 400 lines to be split when next touched. These commits touched files that remain over the limit:

   - `f3cf8c63`: [tests/intake-3.3.spec.ts:621](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:621), 1,166 lines.
   - `df73d5e1`: [tests/layout-m19d.spec.ts:174](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:174), 460 lines.
   - `0d7f38ae`: [tests/polish-2.2d.spec.ts:518](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:518), 548 lines.
   - `04f520ac`: [tests/quick-3.5a.spec.ts:603](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:603), 674 lines.
   - `77b09e24`: [tests/quick-gestures-q4.spec.ts:234](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:234), 406 lines.
   - `636e47ee`: [tests/verify-3.4.spec.ts:273](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:273), 534 lines.
   - `a762a0f6`: [tests/verify-4.2.spec.ts:63](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:63), 453 lines.

   Split each suite into smaller files without changing its test coverage.