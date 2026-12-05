# Codex audit audit-theme-data-honesty-20261201b (Dec 01 12:09, read only, from s4-run)

1. **MINOR — STILL OPEN — [coachData.ts:151](/Users/rabah/projects/anygym-codex-build2/src/db/coachData.ts:151).** The coach treats every finished session as a training date, even if it contains only warm-up sets. For example, finish a warm-up-only session in each of five consecutive weeks, then log a working set this week. The coach can say “5 strong weeks in a row” and recommend a lighter week, although those five sessions did not count as workouts under SPEC 17.1.

   **Fix and test:** Build the coach’s date list from finished sessions that contain at least one qualifying working set. Add an integration test with five warm-up-only sessions and a recent working set; assert that the five sessions do not trigger the consecutive-weeks deload.

   **Existing coverage:** [coach-3.8.test.ts:198](/Users/rabah/projects/anygym-codex-build2/src/db/__tests__/coach-3.8.test.ts:198) checks that warm-up sets are excluded from lift data, and [coach-3.8.test.ts:218](/Users/rabah/projects/anygym-codex-build2/src/lib/__tests__/coach/coach-3.8.test.ts:218) checks the five-week deload rule. Neither checks warm-up-only session dates in the coach’s input.

This was a read-only source review; I did not run the app or tests. I did not verify every path in the app, so this is not an exhaustive assurance that no other data-honesty problems remain.