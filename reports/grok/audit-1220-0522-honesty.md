STATUS: HANDLED by Claude Dec 20: AGREE on the MAJOR (time, distance and pace disagree after a held start with no note): fixed on fix-run-heldnote, merged into s4-run; minors wait for the weekly batch.
Grok Build honesty audit, written Dec 20 05:32 at 39b78349. A second opinion, not orders: SPEC.md wins.

I'll start with the spec, the plan, and the newest audit reports so this pass only covers honesty gaps that are still open.

The last honesty pass found nothing new, and the deadlift stamp is already on the open list. I'll read the spec rules and hunt for numbers the current build still shows without a logged fact.

The last honesty pass closed the chart wording. I'll check the code that still prints a number, muscle, or coach line and look for a case it cannot back up.

I'll confirm the post-fix run numbers against the current code, then write only findings that are not already in the newest reports.

The cold-start path is in the current tree. I'll check how those seconds show up on the live and finish screens, and scan for any other unlisted number that the app cannot back up.

# Grok honesty audit

- MAJOR src/screens/run/RunSummary.tsx:69 — Start a run, get one 65 m fix, then nothing for 45 s, then a good fix, then run about 0.30 km in 1:41 at 3 m/s. The finish screen shows Time 1:56, Distance 0.30 km, and Pace 5:33/km. Those three do not agree: 0.30 km in 1:56 is about 6:27/km. The extra 15 s were added in src/lib/gps/tracker.ts:188 while the bad fix never joined the track, so the map has no dashed stretch and this line never shows the note that those seconds are in the time and out of the pace. The same gate hides it in History at src/screens/history/RunDetail.tsx:52, and the share card in src/lib/run/poster.ts:73 prints the same three numbers with no note. Smallest fix: when heldSec is above 0 and nothing is dashed, show a short line that the first 15 s waited for a fix the app did not keep, so they are in the time and not in the pace. Do not put those seconds back into the pace, and do not count the 40 m from the rejected fix.
