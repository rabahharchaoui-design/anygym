# Codex audit audit-theme-data-honesty-20261203 (Dec 03 15:15, read only, from s4-run)

1. **MAJOR — STILL OPEN — Import can silently drop a distinct exercise session.** [anygymImportV1.ts:155](/Users/rabah/projects/anygym-codex-build2/src/lib/import/anygymImportV1.ts:155), [importHistory.ts:35](/Users/rabah/projects/anygym-codex-build2/src/db/importHistory.ts:35)

   **Counterexample:** Import a file with two exercise entries that both say `planExercise: "Row"` and each have a first session of 10 reps at 50 lb, but have different exercise names or session notes. In review, choose a different exercise for each entry. Both sessions receive the same hash because it excludes the exercise’s own name and session note. Review can offer both, but the save treats the second as a duplicate and skips it.

   **Fix and test:** Give each distinct source session a stable identity that includes enough of the source entry to distinguish these sessions while still recognizing a repeat import. Add an import test with the two entries above: assert both reviewed sessions are saved under their chosen exercises, then import the same file again and assert neither is duplicated.

   **Existing coverage:** [anygymImportV1.test.ts:131](/Users/rabah/projects/anygym-codex-build2/src/lib/import/__tests__/anygymImportV1.test.ts:131) checks stable hashes for its fixture, and [importHistory.test.ts:83](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/importHistory.test.ts:83) checks repeat-import deduplication. Neither covers distinct entries with the same hashed fields.

This is a source-traced finding; I did not run the app or tests. The review did not establish that every app path is free of other data-honesty problems.