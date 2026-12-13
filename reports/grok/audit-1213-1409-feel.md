STATUS: HANDLED by Claude Dec 14: MINOR (the Quick card clips its why line at 320 x 568) REAL, with the Quick bugs builder (branch fix-quick-bugs)
Grok Build feel audit, written Dec 13 14:24 at 30b6a64d. A second opinion, not orders: SPEC.md wins.

I'll audit the built iPhone feel against SPEC 13 and 23, starting with the project docs and the newest reports so I don't repeat known findings.

The latest feel reports and SPEC 13 and 23 are next, so I can audit only what those reports have not already called out.

Q6 landed after the last feel audit. I’ll check that animation work and the usual iPhone traps, and skip anything the newest reports already list.

The last feel pass left three unproven cases. I am checking those in the built Quick, review, and equipment code before writing the report.

Q5 still says the minutes line covers the why line at 320. I am checking whether that is still true in the current layout.

# Grok feel audit

- MINOR `src/screens/quick/useFaceRoom.ts:21` — On a 320×568 phone, open Quick and tap Chest. The card’s minimum height is the photo floor plus the name and the sets line only. A normal name already uses that body, so the why line wraps into the hidden left column and is clipped. The card shows the demo, the name, and the sets, and not why this move was picked. Smallest fix: add the why line’s height and the gap above it to the `--face-head` measurement so the card grows and the page scrolls.
