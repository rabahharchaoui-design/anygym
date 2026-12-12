STATUS: HANDLED by Claude Dec 12: MAJOR (a flick up on the Quick card removes an exercise instead of scrolling to the list) REAL, my Q5 call was wrong: decision: a page that scrolls scrolls; up Remove only where the deck fits; with the Q6 builder. MINOR (button notes overlap at 320) REAL, same builder
Grok Build feel audit, written Dec 12 12:23 at 070772f9. A second opinion, not orders: SPEC.md wins.

I'll audit the built iPhone feel against SPEC 13 and 23, starting with the project docs and the newest reports so I don't repeat known findings.

The newest feel reports and SPEC sections 13 and 23 are next, so the audit stays on built behavior and skips findings already written down.

Q4, Q5, and Q7 landed after the last feel pass. I’ll check those screens for tap size, clipping, scroll traps, and reduced-motion gaps.

I'll verify the two candidate feel bugs against the current code and the newest reports, then write only new findings.

# Grok feel audit

- MAJOR `src/components/deck/useFitsScreen.ts:17` — On an iPhone 15 at normal text, open Quick and tap Chest. The card fills the screen above Swap, Remove, and Keep, and Your list is below the fold. A thumb flick up on the photo, the natural way to reach that list, never scrolls: `scrollHeight` ignores `[data-after-deck]`, so the deck stays `data-up` and `src/components/deck/Curate.module.css:251` sets `touch-action: none` on the card. Past the flick threshold the exercise is removed (Undo brings it back); a shorter flick springs the card back and the list stays hidden. A drag down on the photo does not scroll either. Scrolling only starts on the title, the hint line, or the button row. Smallest fix: count the review list in that fit check so a page that actually scrolls leaves `data-up` unset and the card keeps `pan-y`. Up stays a scroll; Remove stays the button.
- MINOR `src/components/deck/Curate.module.css:204` — On a 320-wide phone, swipe left on a target card until nothing else fits. For 1.8 seconds Swap reads "No other option here" at 13px, forced onto one line. The side column is about 83px and that sentence is about 150px, so it paints across Remove. With one exercise left, tap Remove at 130% text: "Last one stays" widens the middle button and "Swap" and "Keep" paint out of theirs. The buttons do not clip, so the words overlap. Smallest fix: in that same media query, set `white-space: normal` on `.three button[data-note]` so the sentence wraps inside its button.
