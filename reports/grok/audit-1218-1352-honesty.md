STATUS: HANDLED by Claude Dec 18: the MAJOR (a deadlift counts as Legs or Back trained) is Codex job 63-TF1-primaries and is listed in open-bugs-1201.md; minors wait for the weekly batch.
Grok Build honesty audit, written Dec 18 14:00 at 9457659a. A second opinion, not orders: SPEC.md wins.

I'll audit honesty against the spec: what the app shows that it cannot back up. First I'll read the project rules, the plan, and the newest reports so I don't repeat known findings.

The last honesty pass flagged chart wording. I’ll read the newest reports and the checked plan items, then look only for numbers the app still cannot back up.

The chart-wording issues from the last honesty pass are already fixed. I’ll look for new numbers, muscles, and coach lines the current build still cannot back up.

I'll confirm the training-stamp path and that the newest reports do not already list it, then write the audit.

# Grok honesty audit

- MAJOR `src/db/training.ts:36`: Three working sets of barbell deadlift (sheet primary is the lower back only; hamstrings and glutes are secondary) make Quick's Legs row say "Trained today". Three Romanian deadlift sets (primary hamstrings only) make Back and Pull say "Trained today", title a non-plan History row "Quick · Legs + Back", and can tell Today that hamstrings, glutes, and the lower back were trained. `targetsOf` keeps the hinge pattern list (hamstrings, glutes, lower back) after `focusFacts` already found the sheet primaries, and Quick, History, and the schedule count that list. SPEC 20.3 counts a group only after 3 working sets with that group as the primary, and secondaries never count. Smallest fix: stamp proving sets with the sheet primaries from `focusFacts`, mapped to muscle ids, and keep pattern targets for ordering only.
