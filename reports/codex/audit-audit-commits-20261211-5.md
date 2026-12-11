# Codex audit audit-commits-20261211-5 (Dec 11 12:25, read only, from s4-run)

1. **MAJOR — STILL OPEN — commit `24ff9199`, [src/db/equipment.ts:45](/Users/rabah/projects/anygym-codex-build2/src/db/equipment.ts:45).** Answering that one cable stack goes up by 5 lb silently makes 5 lb the answered setting for every other cable station. If another station goes up by 10 lb, its selector can show and save weights that station cannot make. Ask for each station’s step before treating it as answered; add a test with 5 lb and 10 lb stations at the same gym.

2. **MAJOR — STILL OPEN — commit `e1514072`, [src/lib/import/anygymImportV1.ts:177](/Users/rabah/projects/anygym-codex-build2/src/lib/import/anygymImportV1.ts:177).** The hash includes the entire set, including its note. Import a workout, change only a set’s note in the source file, and import again: its hash changes and the workout is saved a second time. Exclude set notes from the identity hash and add a re-import test that changes only a set note.

3. **MINOR — STILL OPEN — commit `b89f93aa`, [src/screens/quick/useDeck.ts:205](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:205).** Remove an exercise, swap the next exercise, then tap the still-visible Undo: `setStage(c)` restores the entire earlier deck, silently discarding the swap as well as undoing the removal. Restore only the removed item while preserving later decisions, and test that sequence.

4. **MINOR — STILL OPEN — commit `058844b0`, [src/components/load/PlateDiagram.module.css:218](/Users/rabah/projects/anygym-codex-build2/src/components/load/PlateDiagram.module.css:218) and [src/screens/settings/Import.module.css:36](/Users/rabah/projects/anygym-codex-build2/src/screens/settings/Import.module.css:36).** Both files were touched while already over CLAUDE.md’s 400-line limit; they remain 542 and 541 lines respectively. Split each stylesheet without changing behavior.

5. **MINOR — STILL OPEN — touched test files remain over 400 lines.** CLAUDE.md requires splitting a file over 400 lines when it is next touched. For example, `017085ef` leaves [tests/quick-gestures-q4.spec.ts:405](/Users/rabah/projects/anygym-codex-build2/tests/quick-gestures-q4.spec.ts:405) at 405 lines. Split the tests by their existing scenarios. The same issue remains in:

   - `bba06a91`: [tests/curate-3.5f.spec.ts:567](/Users/rabah/projects/anygym-codex-build2/tests/curate-3.5f.spec.ts:567), [tests/verify-3.5a.spec.ts:592](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.5a.spec.ts:592)
   - `857beb4e`: [tests/intake-3.3.spec.ts:1163](/Users/rabah/projects/anygym-codex-build2/tests/intake-3.3.spec.ts:1163)
   - `d16fad31`: [tests/layout-m19d.spec.ts:449](/Users/rabah/projects/anygym-codex-build2/tests/layout-m19d.spec.ts:449), [tests/verify-4.2.spec.ts:435](/Users/rabah/projects/anygym-codex-build2/tests/verify-4.2.spec.ts:435)
   - `792fc5de`: [tests/motion-3.5w.spec.ts:657](/Users/rabah/projects/anygym-codex-build2/tests/motion-3.5w.spec.ts:657)
   - `c8992e48`: [tests/quick-3.5a.spec.ts:663](/Users/rabah/projects/anygym-codex-build2/tests/quick-3.5a.spec.ts:663)
   - `7afdea93`: [tests/verify-3.8.spec.ts:566](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.8.spec.ts:566)
   - `5246aaba`: [tests/verify-3.9.spec.ts:407](/Users/rabah/projects/anygym-codex-build2/tests/verify-3.9.spec.ts:407)