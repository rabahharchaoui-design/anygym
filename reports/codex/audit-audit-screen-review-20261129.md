# Codex audit audit-screen-review-20261129 (Nov 29 03:05, read only, from s4-run)

1. **MAJOR — STILL OPEN — [useCandidateReview.ts:115](/Users/rabah/projects/anygym-codex-build2/src/screens/review/useCandidateReview.ts:115)**  
   A slow save can put an already-decided card back on screen. For example, approve A, then mark B wrong before A’s save finishes. When A’s save returns, `setRows(next)` replaces the optimistic state with the database snapshot containing A but not B. B reappears until its queued save finishes, and another tap can record a second, unintended decision for it.  
   **Fix:** Keep pending decisions layered over each committed snapshot, or prevent decisions until the preceding save settles. Add a test that delays A’s write, decides B, releases A, and verifies B never reappears or receives an unintended decision.

2. **MAJOR — STILL OPEN — [ReviewScreen.tsx:117](/Users/rabah/projects/anygym-codex-build2/src/screens/review/ReviewScreen.tsx:117)**  
   Marking the final core exercise wrong immediately replaces the deck with the completion screen, which does not show the reason choices. The default saved verdict is “wrong demo,” even if the actual problem is wrong muscles or cues. The exported review therefore directs the fix at the wrong data.  
   **Fix:** Keep the reason choices available on the completion screen until they expire or are selected. Add a test that marks the final exercise wrong, chooses “Wrong muscles,” and checks the saved and exported verdict.

3. **MINOR — STILL OPEN — [ReviewDeck.tsx:56](/Users/rabah/projects/anygym-codex-build2/src/screens/review/ReviewDeck.tsx:56)**  
   The same transition loses the reason choices in new-exercise review. For example, marking the last “check carefully” card wrong changes the view to the grid and unmounts the deck; marking the last candidate wrong opens the completion screen. In either case the owner cannot specify wrong photo, muscles, or gear after the swipe.  
   **Fix:** Retain and render the pending reason choices across view changes. Test both the transition from careful review to the grid and the final candidate.

4. **MINOR — STILL OPEN — [useCandidateReview.ts:135](/Users/rabah/projects/anygym-codex-build2/src/screens/review/useCandidateReview.ts:135)**  
   Grid marks are erased from local storage before the decision transaction completes. If the page closes or reloads after tapping Approve but before that transaction commits, the grid returns with the previously marked wrong or fix tiles unmarked. A later Approve can save them as approved.  
   **Fix:** Preserve the marks until the transaction commits, and reconcile them against committed decisions on reload. Add a test that pauses the transaction, reloads, and verifies the marked tiles remain marked.

I did not run the tests: the project’s test and status wrappers create log or test-output files, which conflicts with the requested read-only audit. The existing review tests cover ordinary swipes, reasons, undo, and reload, but the cases above need the targeted tests described. I did not establish a specific layout defect at either requested width from code inspection alone.