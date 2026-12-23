STATUS: HANDLED by Claude Dec 23 11:09 PM: AGREE, measured (the unit ended at 571, the bar starts at 552), and it reached further: paused and end confirmation on several phones at large text, and iPhone SE in Safari even at default text. Fixed on s4-run (merge of fix-run-pace-unit; the fields now follow the room they have, not the screen height), shipping with the Dec 24 batch. Left: iPhone SE in Safari at 115% and 130% text still has the pace 12 to 25 px into the controls.
Grok Build feel audit, written Dec 23 20:12 at 48f78505. A second opinion, not orders: SPEC.md wins.

I'll start with the spec, the plan, and the newest Codex and Grok reports so this feel audit only covers real iPhone issues that are not already listed.

The newest feel reports and SPEC sections 13 and 23 are next, so I only judge built screens and skip issues already filed.

The last feel audit named two interval layout bugs. I'll read today's reports, then look only for iPhone feel problems they do not already list.

The live-run pace unit is the one new feel issue still open. I’ll confirm it in the current code and the newest reports before writing the audit.

# Grok feel audit

- MAJOR src/ui/DataField.module.css:47 — On an iPhone 17 Pro Max in Safari (440×763), at the largest text, start a run in miles. Pace sits under Distance and Time, and “/mi” is its own line under the pace number. That line ends about 19 pt under the Pause bar (571 vs 552), the bar is solid graphite, and the numbers page does not scroll, so the unit is covered and the pace has no readable unit. The same cover is there while the run is paused and on the end confirmation. The pace number keeps its size, and the unit grows with the text size, which is what pushes it under the bar. iPhone SE and iPhone 15 are under 760 pt, so the unit already sits beside the number there. Smallest fix: raise that max-height cutoff to at least 763 px (820 px is the cutoff the intake deck already uses for this Safari viewport) so the short unit stays beside the number. A large pace such as 8:30 plus “/mi” fits in the content width.
