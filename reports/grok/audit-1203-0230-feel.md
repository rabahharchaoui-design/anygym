STATUS: HANDLED Dec 3: verified against the code; real points are PLAN item R9 and the M17 round 5 note, a file with no findings needs nothing.
Grok Build feel audit, written Dec 03 02:51 at 058b44c5. A second opinion, not orders: SPEC.md wins.

I'll audit the iPhone feel of what's already built, starting with the spec, plan, and the newest reports so I don't repeat known findings.

The newest feel reports and the spec sections on touch and motion are next, so I can judge only what's already built.

The latest feel reports already name title clipping, chip traps, and a few motion cases. I'll read those, then check the current CSS for problems they do not list.

Previous reports already cover title splits, chip traps, and several Reduce Motion cases. I'll check the shell, inputs, and motion code for problems they do not list.

I'll finish the remaining feel checks against the current screens, then write only new findings.

The open cases are chip labels, short hit targets, and motion that still moves. I'll read those next.

The newest workout change pins Log set over the page. I'll check whether that covers content or the home indicator.

# Grok feel audit

- MAJOR `src/screens/workout/WorkoutScreen.tsx:175` — On an exercise, swipe a set away. "Set removed" and Undo stay up for 5 seconds, and the toast is only lifted 8px (one rest-bar height while the timer is up). Log set is pinned on that same bottom edge (`src/screens/workout/ExerciseView.module.css:71`) and is about 60px tall, so the toast covers the words "Log set". A tap there hits Undo instead of logging the next set. Smallest fix: while an exercise is open, add the pinned dock height to the toast `bottom`, the same way the day list already clears the Start pill.
