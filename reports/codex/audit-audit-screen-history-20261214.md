# Codex audit audit-screen-history-20261214 (Dec 14 09:35, read only, from s4-run)

1. **MAJOR — STILL OPEN — [src/lib/import/importPlan.ts:362](/Users/rabah/projects/anygym-codex-build2/src/lib/import/importPlan.ts:362)**  
   The reason an imported set is uncertain is discarded when the import is saved. For example, a set marked “Hard to read: 6 or 8” returns in History as “Not sure” with one rep count, but the user can no longer see that the other possible count was 8. Save the reason with the set and show it in History. Add an import-and-reopen test that checks the original reason survives.

2. **MINOR — STILL OPEN — [src/screens/history/HistoryDetail.tsx:59](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:59)**  
   Saved set notes are never displayed. For example, if an imported weight cannot be converted to available plates, the app saves a note such as “0.3 lb per side,” but History shows only “Not sure” and the reps. The original weight is inaccessible from this screen. Display `s.note` beside the set and add a test for an imported per-side weight that cannot be resolved.

3. **MINOR — STILL OPEN — [src/screens/history/detailMeta.ts:14](/Users/rabah/projects/anygym-codex-build2/src/screens/history/detailMeta.ts:14)**  
   The screen labels a partial sum as the workout’s lifted total. For example, a sure set of 100 lb × 10 and an uncertain weighted set show “1,000 lb lifted,” even though the latter set is excluded. Either omit the total when weighted working sets are uncertain or label it clearly as the total of known sets. Add a test with both sure and uncertain sets.

4. **MINOR — STILL OPEN — [src/screens/history/RunRecords.tsx:37](/Users/rabah/projects/anygym-codex-build2/src/screens/history/RunRecords.tsx:37)**  
   If the first runs read fails, selecting Heatmap shows “No routes yet” beneath the load error. The app does not know that there are no routes. Suppress the empty state until a successful read exists; add a test that fails the initial read and opens Heatmap.

5. **MINOR — STILL OPEN — [src/screens/history/HistoryDetail.tsx:62](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:62)**  
   History identifies warm-up sets but presents saved drop sets and sets to failure as ordinary sets. For example, a saved drop set appears as another numbered working set, losing its type on review. Show the saved type for drop and failure sets and test both.

I did not run tests or make changes, to honor the read-only instruction. The layout findings were assessed from code only; I did not verify the screens visually at either requested width.