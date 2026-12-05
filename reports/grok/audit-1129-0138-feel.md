STATUS: HANDLED Nov 29: both Reduce Motion points are real, added to M19e (triage 18)
Grok Build feel audit, written Nov 29 01:58 at 472bc074. A second opinion, not orders: SPEC.md wins.

I'll audit the built iPhone feel against SPEC 13 and 23, starting with the project docs and the newest reports so I don't repeat what's already listed.

Project rules are in. Next I’ll read SPEC 13 and 23, the built plan items, and the newest Codex and Grok reports.

The last feel audit already covers the finish-stat clip and the toggle overlap. I’ll look through the built screens for new tap, clip, safe-area, and motion problems.

Global viewport and motion hooks are in place. I’ll measure the controls and motion that can still fail on a narrow phone.

I'll finish the feel audit by measuring the unreported clip candidates and confirming the reduced-motion cases before writing the report.

# Grok feel audit

- MINOR src/screens/today/Coach.module.css:116 — With Reduce Motion on, tap "2 lifts holding steady" on Today. The chevron still spins 180° over 160ms, and the extra rows still grow open over 240ms (`grid-template-rows` at line 126). SPEC 13.2 and 23.3 say that movement becomes a crossfade. Smallest fix: under `prefers-reduced-motion: reduce`, set `transition: none` on `.more svg` and `.reveal`.
- MINOR src/screens/intake/IntakeReveal.module.css:91 — With Reduce Motion on, tap "Why this plan" on the plan reveal. The mark still rotates from 45° to 225° over 160ms. The reduced-motion block in this file only fades the week rows and the check. Smallest fix: in that same block, set `transition: none` on `.whySummary::after`.
