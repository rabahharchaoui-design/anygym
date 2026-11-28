# Codex audit audit-screen-quick-20261129 (Nov 29 02:55, read only, from s4-run)

1. **MAJOR — STILL OPEN — [QuickScreen.tsx:110](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:110)**  
   Quick workout still shows style-based concept cards. SPEC 20.3 calls for eight targets, led by Best for today, with recovery-based ordering and facts. For example, someone looking for Push cannot reliably choose that target or see whether it was recently trained. Replace the concept menu with the specified target menu and add tests for target order, no history, and logged-set recovery facts.

2. **MAJOR — STILL OPEN — [QuickScreen.tsx:245](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:245)**  
   “Pick exercises myself” starts or resumes a workout directly. The SPEC 20.3 addendum requires a swipe builder with Add, Skip, a time meter, suggested next moves and a search escape. For example, tapping the link never offers the requested exercise deck. Route it to the builder and add an end-to-end test that adds an exercise and starts the resulting workout.

3. **MAJOR — STILL OPEN — [QuickScreen.tsx:114](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:114)**  
   Hiding an exercise does not update the already-built ideas during the same visit. Hide a move, go back to the ideas, and pick the same card: its stale exercise list can offer and start the exercise just marked “never show.” Rebuild or filter ideas when `neverNow` changes, and test hiding, going back, and selecting the same idea.

4. **MAJOR — STILL OPEN — [useDeck.ts:172](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:172)**  
   Undo restores the entire deck snapshot from before a hide. If someone hides a card, swaps the replacement, then taps the still-visible Undo, the later swap is silently lost. Make Undo reverse only the hide while preserving subsequent decisions, or expire the Undo as soon as another decision is made. Add a test for that sequence.

5. **MINOR — STILL OPEN — [QuickScreen.tsx:261](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:261)**  
   Preview can remain a blank screen after a read failure. The failure sets `failed`, but this early return takes precedence while `previewDone` is false. For example, a rejected database read leaves no error or back button. Show a recoverable error state for Preview failures and test a rejected read.

6. **MINOR — STILL OPEN — [QuickScreen.tsx:230](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/QuickScreen.tsx:230)**  
   The saved deck is cleared before the workout is successfully created. If the start transaction fails, the screen offers Retry, but reloading first loses the curated deck. Clear it only after a successful start, and test a failed start followed by reload.

7. **MINOR — STILL OPEN — [useDeck.ts:156](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/useDeck.ts:156)**  
   A failed save of “never show” is silently ignored while the screen says the exercise was hidden. If storage rejects the write, it can return on a later visit. Report the failure and keep the action retryable; test a rejected `recordNever` write.

I did not run the tests: the user requested no file creation or changes, and the project’s preferred test wrappers write logs. I also did not verify the layouts in a live browser, so I have not reported an unconfirmed clipping issue.