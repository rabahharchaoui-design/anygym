STATUS: HANDLED by Claude Dec 27 2:14 AM: both Reduce Motion drag items are with a builder on branch fix-reduce-motion-drag (held for G's yes like the rest).
Grok Build feel audit, written Dec 27 02:01 at 89d1ab1f. A second opinion, not orders: SPEC.md wins.

I'll start with the spec, the plan, and the newest audit reports so this feel pass only covers what's already built and doesn't repeat known findings.

The spec and the latest audit reports come next, so I only judge shipped behavior and skip findings already written down.

The Dec 26 feel audit found nothing new. I'll read SPEC 13 and 23, then look at code that landed after that report.

I'll confirm the exact lines for the reduced-motion drag cases before writing the audit, and I won't repeat anything already in the newest reports.

# Grok feel audit

- MINOR src/screens/workout/SwipeRow.tsx:332: With Reduce Motion on, swipe a set row left in a workout. The row and the Delete label slide with the finger the whole drag (`place` still writes `translate3d` at line 101). A full swipe then fades the row away, so only the drag ignores the setting. Smallest fix: when `prefersReducedMotion()` is true, do not translate during the move; keep the long-press menu and the existing fade on commit.
- MINOR src/screens/quick/ReviewList.tsx:89: With Reduce Motion on, open a Quick workout and drag a review row by its handle. The row follows the finger, and on drop the other rows still glide into place, because `FADE` is a position tween and the drag is started anyway. Smallest fix: when reduced motion is on, do not call `drag.start` (the handle tap already opens Move) and use a zero-duration transition so the rows change place immediately.
