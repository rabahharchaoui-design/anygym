STATUS: HANDLED by Claude Dec 19: AGREE to check the MAJOR (the exercise label spills under the name at 320 wide and 130% text with the rest clock showing): fix in progress on fix-head-row; minors wait for the weekly batch.
Grok Build feel audit, written Dec 18 22:10 at 0c11460d. A second opinion, not orders: SPEC.md wins.

I'll audit iPhone feel against the spec and the newest reports, then only list problems those reports do not already cover.

The newest feel reports come first so I do not repeat them. Next I will read SPEC 13 and 23 and the built plan items.

I'll confirm the exercise-header line numbers and that this clip is not already in the newest reports, then write the audit.

# Grok feel audit

- MAJOR src/screens/workout/ExerciseHead.module.css:15: On a 320-wide phone at 130% text, log a set so the rest clock shows. "Exercise 1 of 6" is left about 54 px beside How to, "1:30", and the more button, wraps to about 87 px, and the row stays 48 px tall, so the words spill out and the exercise name (opaque background on the next row) covers them. The user cannot read which exercise this is. Smallest fix: keep a 48 px minimum and let the row grow, or move the clock or How to off that row when the label cannot stay inside 48 px.
