# Codex audit audit-commits-20261212-3 (Dec 12 07:57, read only, from s4-run)

1. **MAJOR — STILL OPEN — commits `7f2e56d3` and `e2cc488e`: [useReview.ts:56](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:56), [useReview.ts:38](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useReview.ts:38).** A user can turn on the abs finisher, remove every original exercise, then turn the finisher off. That removes both remaining exercises, leaving an empty workout and a disabled Start button. Removing one of those two exercises also triggers the effect at line 38, which removes the other. Guard both paths so the workout retains at least one exercise, and add a test for each sequence.

2. **MINOR — STILL OPEN — touched test files exceed 400 lines.** CLAUDE.md requires a file over 400 lines to be split when next touched. These commits left the following files over that limit:

   - `f3cf8c63`: [intake-3.3.spec.ts:621](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:621) — 1,166 lines.
   - `04f520ac`: [quick-3.5a.spec.ts:603](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:603) — 674 lines.
   - `bba06a91`: [verify-3.5a.spec.ts:469](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:469) — 592 lines; [curate-3.5f.spec.ts:330](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:330) — 567 lines.
   - `0d7f38ae`: [polish-2.2d.spec.ts:518](/Users/rabah/projects/anygym-codex-build2/tests/polish-2.2d.spec.ts:518) — 548 lines.
   - `636e47ee`: [verify-3.4.spec.ts:273](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.4.spec.ts:273) — 534 lines.
   - `df73d5e1`: [layout-m19d.spec.ts:174](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:174) — 460 lines.
   - `a762a0f6`: [verify-4.2.spec.ts:63](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:63) — 453 lines.
   - `77b09e24`: [quick-gestures-q4.spec.ts:234](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:234) — 406 lines.

   Split each into smaller test files without changing the assertions or coverage.