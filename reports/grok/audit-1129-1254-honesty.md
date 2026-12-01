STATUS: HANDLED Dec 1: verified against the code (reports/codex/review-batch-1201.md, Table B in the session notes); the real points are PLAN item R7, files with no findings need nothing.
Grok Build honesty audit, written Nov 29 13:05 at fb74f5fa. A second opinion, not orders: SPEC.md wins.

I'll read the project rules, spec, plan, and the newest audit reports first, then check the built code for numbers, muscles, demos, and coach lines the app cannot back up.

The newest honesty report is from Nov 28. I'll read that, today's Codex screen audits, and the spec's honesty rules so I don't repeat known findings.

The hold-line bug is the lead. I'll confirm the exact code path and whether the overhead-press muscle sentence is a separate, unreported problem before writing the audit.

# Grok honesty audit

- MAJOR `src/lib/coach/levelUp.ts:75` — Last week you log Front Squat twice and another lift earns a raise, with Auto level up left off. Monday's Quick workout is 3×7 (target 8–12). Friday's Six Week Volume week 1 Front Squat is 5×6, and you hit 6 on every set. Today shows the Level up card. Open "1 lift holding steady" and it says "Holding steady: 3 sets fell short of 6 reps." Those three sets were 7 reps. They missed 8, not 6. The miss count uses each session's own range (`missedCount` in `src/lib/coach/sets.ts:30`), then the sentence quotes only the newest session's floor (`latest.range`). The same newest range is reused at line 77 ("aim for 6 reps on every set first") when an earlier session missed a higher top and nothing fell under a floor. Smallest fix: quote one floor or top only when every session that week was scored against that same range. Otherwise say the sets missed their own targets and do not print a single rep number.
