I found six issues still present in the reviewed source, ordered by severity. All were recorded in earlier reports and are marked **STILL OPEN**. I excluded several ledger entries whose current code has since changed.

1. **MAJOR — STILL OPEN: A backup taken during a run silently loses that run on restore.** [backup.ts:39](/Users/rabah/projects/anygym/src/db/backup.ts:39)  
   A user can back up during a run, but restore filters out unfinished runs and their recorded routes. The backup screen says it will “save everything” and gives no warning. Preserve the recorded run in a recoverable form, or block backup while a run is active and explain that it must be finished first.

2. **MAJOR — STILL OPEN: Retrying a failed Hide can hide the wrong exercise.** [useDeck.ts:259](/Users/rabah/projects/anygym/src/screens/quick/useDeck.ts:259)  
   If hiding a Quick workout exercise fails, the user moves to another card, and then taps **Try again**, the retry can call `neverRef.current()` on the card now on top. That bans a different exercise from future suggestions. Capture the original exercise and retry the operation for that ID, regardless of the current deck position; reconcile the deck without replacing later decisions.

3. **MAJOR — STILL OPEN: Undoing Remove can erase a later swap.** [useDeck.ts:208](/Users/rabah/projects/anygym/src/screens/quick/useDeck.ts:208)  
   Remove an exercise, swap another exercise, then tap the removal’s **Undo**. The whole deck returns to its earlier snapshot, silently reversing the swap. Undo only the removal: reinsert the removed item and restore its associated plan information against the current deck, retaining subsequent changes.

4. **MAJOR — STILL OPEN: A long exercise name scrolls away from the current set at 320 px.** [usePinFits.ts:18](/Users/rabah/projects/anygym/src/screens/workout/usePinFits.ts:18)  
   When the name wraps on the smallest supported width, the app deliberately stops pinning it. The user can see a set without seeing which exercise it belongs to, contrary to SPEC 13.5’s requirement to keep the exercise name and current set together. Keep a compact, accessible name visible with the current set and verify long names at normal and 130% text. This is a source-based finding; I did not visually verify the layout on a device.

5. **MINOR — STILL OPEN: A reconnect can leave the offline voice pack incomplete.** [warmAcrossPageHide.ts:18](/Users/rabah/projects/anygym/src/hooks/warmAcrossPageHide.ts:18)  
   If connectivity returns while a download is still pending, the `online` event is ignored. If that download then fails, no retry occurs until another qualifying event, so a later offline run may lack voice clips. Remember a reconnect received during an active save and retry once after it settles if files are still missing.

6. **MINOR — STILL OPEN: VoiceOver omits interval details from the run goal.** [RunStart.tsx:196](/Users/rabah/projects/anygym/src/screens/run/RunStart.tsx:196)  
   The button’s explicit accessible name includes the interval preset name but excludes its visible details, such as the run and walk durations. A VoiceOver user must reopen the picker to review them. Include `goal.detail`, when present, in the accessible name and check both preset and custom intervals.

This was a read-only source review at commit `37aa84ec`, with existing uncommitted report changes present in the workspace. I did not run the app, tests, or an iPhone/VoiceOver session; the findings above are based on current code and earlier reports, not fresh device reproduction.