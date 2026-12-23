STATUS: NEW
Grok Build feel audit, written Dec 23 20:12 at 48f78505. A second opinion, not orders: SPEC.md wins.

I'll start with the spec, the plan, and the newest Codex and Grok reports so this feel audit only covers real iPhone issues that are not already listed.

The newest feel reports and SPEC sections 13 and 23 are next, so I only judge built screens and skip issues already filed.

The last feel audit named two interval layout bugs. I'll read today's reports, then look only for iPhone feel problems they do not already list.

The live-run pace unit is the one new feel issue still open. I’ll confirm it in the current code and the newest reports before writing the audit.

# Grok feel audit

- MAJOR src/ui/DataField.module.css:47 — On an iPhone 17 Pro Max in Safari (440×763), at the largest text, start a run in miles. Pace sits under Distance and Time, and “/mi” is its own line under the pace number. That line ends about 19 pt under the Pause bar (571 vs 552), the bar is solid graphite, and the numbers page does not scroll, so the unit is covered and the pace has no readable unit. The same cover is there while the run is paused and on the end confirmation. The pace number keeps its size, and the unit grows with the text size, which is what pushes it under the bar. iPhone SE and iPhone 15 are under 760 pt, so the unit already sits beside the number there. Smallest fix: raise that max-height cutoff to at least 763 px (820 px is the cutoff the intake deck already uses for this Safari viewport) so the short unit stays beside the number. A large pace such as 8:30 plus “/mi” fits in the content width.
