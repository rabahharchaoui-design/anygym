# Codex audit audit-screen-history-20261129 (Nov 29 02:44, read only, from s4-run)

1. **MAJOR — STILL OPEN — [HistoryDetail.tsx:62](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:62)**  
   An uncertain warm-up set is shown without “Not sure.” For example, an imported warm-up whose weight was hard to read appears as an ordinary confirmed set. Show the uncertainty marker for warm-ups as well, and add a test with an imported uncertain warm-up.

2. **MAJOR — STILL OPEN — [HistoryScreen.tsx:92](/Users/rabah/projects/anygym-codex-build2/src/screens/HistoryScreen.tsx:92)**  
   Imported workouts appear in reverse file order. The database read sorts `startedAt` descending, and the imported group renders that order unchanged. A file containing workouts 1, 2, 3 therefore displays 3, 2, 1, despite SPEC 9.3 requiring order preserved. Sort imported rows by `importSeq` ascending and test the displayed order across multiple imports.

3. **MINOR — STILL OPEN — [HistoryDetail.tsx:59](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:59)**  
   Saved set notes are never displayed. For example, an import can save a note explaining an unresolved per-side weight, but History shows only the reps and “Not sure,” leaving the user unable to see that saved context. Display `s.note` alongside its set and test an imported set with a note.

4. **MINOR — STILL OPEN — [RunRecords.tsx:35](/Users/rabah/projects/anygym-codex-build2/src/screens/history/RunRecords.tsx:35)**  
   If the first runs read fails, the error appears but the view switch remains usable; selecting Heatmap then says “No routes yet,” even though the app could not read the runs. Hide the records and heatmap contents when there is an error and no previous data; test a failed initial read and retry.

5. **MINOR — STILL OPEN — [HistoryScreen.tsx:83](/Users/rabah/projects/anygym-codex-build2/src/screens/HistoryScreen.tsx:83)**  
   SPEC 9.1 calls for calendar dots and an exercise history chart, but this screen has only the list and detail links. A user cannot inspect workout dates on a calendar or see an exercise’s load over time. Add those views and tests for saved data and empty history. PLAN 7.1 already tracks this work.

6. **MINOR — STILL OPEN — [RunRow.tsx:8](/Users/rabah/projects/anygym-codex-build2/src/screens/history/RunRow.tsx:8)**  
   Runs have no run icon in the mixed list, although SPEC 12.9 requires one. For example, a run titled “Intervals” has no visual run indicator. Add an accessible run icon and test that a mixed feed distinguishes run rows.

I did not run the existing tests or the status script: the request prohibits creating files, and the status script writes a log. Layout findings at 393 × 852 and 320 wide remain unverified; I found no sufficiently substantiated clipping issue from code inspection alone.