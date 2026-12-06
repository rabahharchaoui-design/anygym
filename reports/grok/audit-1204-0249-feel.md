STATUS: HANDLED Dec 6: verified against the code (reports/codex/review-batch-1206.md); real points are PLAN item R10; "Continue hidden under the rest bar" was not real (measured on iPhone 15).
Grok Build feel audit, written Dec 04 03:09 at 60360c19. A second opinion, not orders: SPEC.md wins.

I'll audit the iPhone feel of what's already built, starting with the spec, the plan, and the newest reports so I don't repeat known findings.

The newest feel reports come next, then the spec sections that define what “iPhone feel” means for this app.

The last feel pass already logged the toast over Log set, title splits, and a few motion cases. I'll look through the shell and newer screens for problems those reports do not list.

The rest of the audit is confirming whether the day-list Start pill and the rest bar can occupy the same band, and whether the picker tick still animates under Reduce Motion. I'll read those paths and skip anything the newest reports already list.

The day-list comment says the Start pill stays above the rest bar. I'll check whether sticky positioning actually does that, and whether the picker tick still moves when Reduce Motion is on.

# Grok feel audit

- MAJOR `src/screens/workout/DayList.module.css:270` — On Legs day, log the first squat set and go back while 1:30 is counting. The list is long, so Continue sticks 8px above the bottom of the list (`bottom: var(--space-2)`). That inset is from the scrollport, and the list’s padding does not lift it. The rest bar is an opaque 64px strip on top of that same edge (`src/screens/workout/RestDock.module.css:3`, `src/screens/workout/WorkoutDock.module.css:45` at z-index 4), and the 56px pill sits entirely inside it. Continue is hidden. A thumb tap where it was hits −15, +15, or Skip. Smallest fix: while `[data-resting]`, set `.startDock { bottom: calc(var(--rest-height) + var(--space-2)); }` and keep the list’s padding-bottom at least that large so the pill does not cover the last row at the end of the scroll.
- MINOR `src/screens/workout/Picker.module.css:138` — With Reduce Motion on, open Add exercise and tap a row that is not in the workout yet. The check still scales from 60% to full size on a spring (`--dur-fast` 160ms, `--ease-spring`). Nothing in this file reads `prefers-reduced-motion`. Smallest fix: under that query, keep the opacity fade and set `.tick svg` transform to `none`.
