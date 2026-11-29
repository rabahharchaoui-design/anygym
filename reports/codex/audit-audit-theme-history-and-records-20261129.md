# Codex audit audit-theme-history-and-records-20261129 (Nov 29 16:47, read only, from s4-run)

1. **MAJOR — STILL OPEN — [efforts.ts:96](/Users/rabah/projects/anygym-codex-build2/src/lib/run/efforts.ts:96)**  
   Run records can show a slower time than the runner achieved. The calculation tries starts only at recorded GPS points. For example, with points at 0, 3,000 and 7,000 meters, covering the first 3,000 meters in 1,500 seconds and the next 4,000 in 1,000 seconds, the fastest 5 km starts between points and takes 1,500 seconds. The app reports 2,000 seconds. This can also award the record to the wrong run. Check intervals that end at each recorded point as well as those that start at one, interpolating the other endpoint. Add this uneven-pace case to the run-record tests. Existing tests cover constant pace, a faster segment starting at a recorded point, and GPS gaps, but not this case.

2. **MAJOR — STILL OPEN — [HistoryDetail.tsx:63](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:63)**  
   An uncertain warm-up is displayed as confirmed. Import a warm-up whose weight is marked uncertain, then open the workout in History: it says “Warm up” but omits “Not sure.” Show the uncertainty marker for warm-ups too, and add a History detail test for an imported uncertain warm-up. Existing import tests cover saving uncertainty, but not its display for warm-ups.

3. **MINOR — STILL OPEN — [HistoryScreen.tsx:92](/Users/rabah/projects/anygym-codex-build2/src/screens/HistoryScreen.tsx:92)**  
   Imported workouts appear in reverse file order. Import workouts 1, 2 and 3; History renders 3, 2 and 1 because the database reads newest first and the imported group retains that order. Sort imported rows by `importSeq` ascending and test the displayed order across imports. Existing tests verify that import sequence numbers are saved and that an imported workout is grouped separately; they do not check the order of multiple imported rows.

4. **MINOR — STILL OPEN — [HistoryDetail.tsx:59](/Users/rabah/projects/anygym-codex-build2/src/screens/history/HistoryDetail.tsx:59)**  
   Set notes are saved but absent from History. For example, import a set with a note explaining an uncertain weight, then open it: the numbers and “Not sure” appear, but the explanation does not. Display the saved note alongside the set and add a detail-view test. Existing import tests verify that notes are stored, not that History shows them.

I did not run tests or the status script because this was a read-only audit; the status script writes a log.