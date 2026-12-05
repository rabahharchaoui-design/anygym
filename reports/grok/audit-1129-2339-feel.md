STATUS: HANDLED Dec 1: verified against the code (reports/codex/review-batch-1201.md, Table B in the session notes); the real points are PLAN item R7, files with no findings need nothing.
Grok Build feel audit, written Nov 30 00:01 at 86410dbd. A second opinion, not orders: SPEC.md wins.

I'll audit the built iPhone feel against SPEC 13 and 23, starting with the spec, the plan, and the newest reports so I don't repeat what's already listed.

The newest feel report is from today. I'll read SPEC 13 and 23 next, then the latest Codex and Grok reports, so new findings stay separate from ones already listed.

Previous feel reports already cover the known clips and two Reduce Motion cases. I'll look for new tap, clip, safe-area, hover, viewport, and motion problems in the current CSS.

The ready list already fades when Reduce Motion is on. I'll check the other motion paths and the narrow-screen labels that can still clip.

I'll finish the feel audit from the code and the newest reports, and only keep problems those reports do not already list.

The last feel report only covers two Reduce Motion cases. I'll check the workout and Today layouts those reports never measured.

The 320-wide shots are the evidence. I'll measure where the type actually sits before calling anything a clip.

# Grok feel audit

- MAJOR src/ui/TopBar.module.css:86 — On an iPhone 15 at the largest text, the Today title splits mid-word: "Toda" on the first line and "y" alone on the second. The same split is on iPhone SE and the 320-wide floor (reports/monolith/m17/today-large-iPhone-15-Pro.jpg, today-large-iPhone-SE.jpg, today-large-320-floor.jpg). `.large[data-giant]` is `clamp(64px, 22.3vw, 96px)`, and the 130% text makes that about 114px on a 393-wide phone, so "Today" is wider than the row. "History" uses this same title. Smallest fix: cap `.large[data-giant]` near `min(var(--text-mono-title), 20vw)` and set `overflow-wrap: normal` on it so a short title stays one line.
- MINOR src/components/hint/Hint.module.css:69 — On the 320-wide floor at the largest text, the first-time line "Tap the check when you finish a set" is one nowrap line pinned to the right (src/screens/workout/SetTable.module.css:177), so it runs off the screen and only a scrap shows beside Log set (reports/monolith/m17/workout-exercise-large-320-floor.jpg). `.bubble[data-plain]` never clears the compact `white-space: nowrap`. Smallest fix: on `.bubble[data-plain]` set `white-space: normal`, and on `.hint` pin `left: 0; right: 0` with `justify-content: flex-start` so the sentence wraps inside the table.
- MINOR src/screens/workout/Picker.module.css:35 — In the exercise picker, a vertical swipe that starts on the body-part chips does not scroll the list. `.chips` is `overflow-x: auto` and `touch-action: pan-x`, so the finger never pans the sheet. Smallest fix: `touch-action: pan-x pan-y` on `.chips`.
- MINOR src/components/load/PlateDiagram.module.css:293 — On the plate picker, a vertical swipe that starts on the plate row does not scroll the sheet, including when the row does not scroll sideways (six or seven plates). `.tray` always sets `touch-action: pan-x`. Smallest fix: use `pan-x` only on `.tray[data-scroll]`, and `pan-x pan-y` otherwise.
