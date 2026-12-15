STATUS: HANDLED by Claude Dec 15: three MINOR Reduce Motion findings taken as REAL by reading; in open-bugs-1201.md for the next bug batch
Grok Build feel audit, written Dec 15 06:39 at e8fd38d9. A second opinion, not orders: SPEC.md wins.

I'll audit the iPhone feel of what's already built, starting with the spec, plan, and the newest Codex and Grok reports so I don't repeat known findings.

The newest feel reports are from December 14. I'll read those and SPEC 13 and 23 before looking at the code.

The last feel pass and the December 14 Codex reports already cover the Quick map, the time meter, intake scale-in, and import scroll. I'll look for new tap, clip, safe-area, and motion problems in the built UI.

The last pass left a few motion cases unread. I'll check those against reduced motion, then write the audit.

Motion blocks exist on those files. I'll read the ones that still name a movement animation under reduced motion.

# Grok feel audit

- MINOR src/ui/Sheet.tsx:173: With Reduce Motion on, open a sheet such as the gym picker and pull the grabber down. The sheet does not close, because drag is turned off (`drag={reduce ? false : 'y'}`), and a scrolling sheet also refuses to start the drag at line 200. A tap on the grabber still closes it. Keep recognizing the pull and close with the fade this file already uses when Reduce Motion is on, without moving the sheet.
- MINOR src/components/exercise/DemoViewer.tsx:67: With Reduce Motion on, open a form demo and swipe down on the photo. The viewer stays open because `drag` is false. A tap or Close still dismisses it. Keep the swipe and close with the existing fade, without moving the photo.
- MINOR src/screens/workout/finish/Exercises.module.css:40: With Reduce Motion on, finish a workout that logged a set and tap Exercises. The chevron still rotates 180 degrees. Set `.listChevron` to `transition: none` under `prefers-reduced-motion: reduce`.
