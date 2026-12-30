STATUS: HANDLED by Claude Dec 29: late, my miss. One MINOR (deck card still follows the finger with Reduce Motion on), on the open list.
Grok Build feel audit, written Dec 27 18:47 at 205f9d7f. A second opinion, not orders: SPEC.md wins.

I'll start with the project rules and the newest feel reports, then audit only the iPhone issues those reports have not already listed.

The newest reports come first so I only flag feel issues they have not already called out. I'll pull SPEC 13 and 23 and the checked plan items next.

The Dec 27 feel audit already lists two reduced-motion drag bugs. I'll look at what shipped after that and scan the built screens for new tap, clip, safe-area, and motion problems.

The last feel pass is already stale against today's checkpoint. I'll inspect the new screens and scan for tap, clip, safe-area, and motion bugs those reports do not list.

I'll confirm the deck drag still moves under Reduce Motion and that the newest reports don't already list it, then write only new findings.

# Grok feel audit

- MINOR src/components/deck/deckPaint.ts:25: With Reduce Motion on, swipe a Quick card (Quick, then a muscle such as Chest) or a Replace card. The front card still slides with the finger. `paint` writes `translate3d` for a sideways drag even in the reduced branch (that branch only drops the rotate), and an up swipe writes `translate3d` before the reduced check, so the card moves on both axes. SPEC 13.2 and 23.3 say a drag must not move. The keep, swap, and remove cues already fade, and the release path already fades the card out. Smallest fix: when `reduced` is true, do not set a transform in `paint` (leave the card where it is).
