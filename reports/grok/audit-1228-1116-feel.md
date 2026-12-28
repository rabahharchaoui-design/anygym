STATUS: HANDLED by Claude Dec 28: one MINOR only (Reduce Motion: priority rows still slide when reordered); on the open list.
Grok Build feel audit, written Dec 28 11:23 at 82987e9b. A second opinion, not orders: SPEC.md wins.

I'll audit iPhone feel against SPEC 13 and 23, starting with the spec, plan, and the newest Codex and Grok reports so I don't repeat what's already listed.

The newest feel reports come first so I only look for problems they have not already called out. I'll pull SPEC 13 and 23 and the plan next.

The Dec 27 feel audit already lists a reduced-motion deck drag. I'll read the recent reports and SPEC 13 and 23, then look only for new iPhone-feel bugs in built screens.

The Dec 28 checkpoint added polish screens after the last feel audit. I'll read those UI changes and the newest reports so I only flag problems that are still unlisted.

POL1 and the 7.4 polish landed after the last feel audit. I'll read those new screens for tap size, clipping, safe area, and reduced-motion bugs.

# Grok feel audit

- MINOR src/screens/intake/FocusRank.tsx:55: With Reduce Motion on, pick enough focus areas that Rank appears (five or more whose shares differ), open Your priorities, and drag a row by its handle. The row follows the finger, and letting go or tapping an arrow still slides the other rows into place, because `drag.start` always runs and the reduced transition at line 54 is `FADE`, a position tween. SPEC 13.2 and 23.3 say that movement becomes a crossfade. The up and down arrows already reorder. Smallest fix: when `reduce` is true, do not call `drag.start`, and use a zero-duration transition so the rows change place immediately. Under `prefers-reduced-motion: reduce`, set `.handle` in src/screens/intake/Focus.module.css:197 to `touch-action: manipulation` so a finger on the handle can still scroll the sheet.
