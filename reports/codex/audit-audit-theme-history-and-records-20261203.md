# Codex audit audit-theme-history-and-records-20261203 (Dec 03 04:08, read only, from s4-run)

1. **MINOR — STILL OPEN — [HistoryDetail.tsx:62](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:62).** History does not identify drop sets or sets taken to failure. For example, log one normal set and one drop set, finish the workout, and open it in History: both appear as ordinary numbered sets. The saved distinction matters because drop sets do not count toward records or progression.

   **Fix:** Show “Drop set” for `kind === 'drop'` and “All out” for a working set with `failure === true`. Add a History detail test that saves and displays normal, warm-up, drop, and failure sets. Existing [record tests](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/records.test.ts:22) cover excluding drop sets from records, but do not cover their History display.

This was a read-only source audit; I did not run the app or tests.