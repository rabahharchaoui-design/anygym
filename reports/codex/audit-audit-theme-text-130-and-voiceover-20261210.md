# Codex audit audit-theme-text-130-and-voiceover-20261210 (Dec 10 19:09, read only, from s4-run)

1. **MINOR — STILL OPEN — [SetRows.tsx:113](/Users/rabah/projects/anygym-codex-build2/src/screens/workout/SetRows.tsx:113).** After logging a set, its row still displays the previous session’s result, but the button’s accessible label omits it. For example, if last time was 100 lb × 8 and today’s logged set is 105 lb × 8, VoiceOver can read today’s set but cannot read the visible “Last time” value from that row.

   **Fix and test:** Include `last` in the logged row’s accessible label, identified as “Last time,” when a previous result exists. Add a test that logs a set with different previous and current values and checks that its accessible name contains both.

2. **MINOR — STILL OPEN — [TimeMeter.tsx:14](/Users/rabah/projects/anygym-codex-build2/src/screens/quick/builder/TimeMeter.tsx:14).** In the Quick builder, the exercise count is inside an element with `role="meter"`. The meter exposes its value as “minutes of budget,” while its descendants are presentational to accessibility tools. After adding an exercise, VoiceOver therefore has no separate readable “1 exercise” line, although it is visible.

   **Fix and test:** Move the exercise-count text outside the meter, give the meter its own accessible name, and check both in the accessibility tree after adding an exercise. The existing [quick-q8.spec.ts:111](/Users/rabah/projects/anygym-codex-build2/tests/quick-q8.spec.ts:111) checks the visible count, not its VoiceOver exposure.

These findings are based on source and test inspection. I did not run the test suite or verify VoiceOver on an iPhone; the read-only instruction also ruled out the project’s test wrappers, which write artifacts.