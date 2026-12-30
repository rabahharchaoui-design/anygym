STATUS: HANDLED by Claude Dec 30 9:14 PM: one MINOR (a drag starting in the left 28 px of the live run map does nothing), recorded in open-bugs-1201.md, not fixed now.
Grok Build feel audit, written Dec 30 18:58 at 2c3d4ea2. A second opinion, not orders: SPEC.md wins.

I'll start with the project rules and the newest feel-audit reports so this pass only covers problems they have not already listed.

The newest Grok feel note is from Dec 29. Next I’ll read SPEC 13 and 23, the checked plan items, and the latest Codex and Grok reports.

The Dec 29 feel passes reported nothing new. I’ll read the last reports that listed real findings, then check only what changed after them.

The last two feel passes listed nothing new. I’ll check what landed after Dec 29 and scan the built screens for feel bugs those reports do not already name.

The run screens changed after the last feel pass. I’ll read those layouts for clipping, tap size, safe area, and reduced motion.

I'll confirm the live-map edge gesture in the current code, then write only findings that are not already in the newest reports.

# Grok feel audit

- MINOR src/screens/run/LiveRun.tsx:214 — During a live run, on the map page, a drag that starts within 28px of the left edge does nothing. The strip (src/screens/run/Live.module.css:254, full height, `touch-action: none`, on top of the map) calls `setPointerCapture` on pointer down, and a vertical drag (LiveRun.tsx:119) then clears the page-turn without giving that gesture to the map. A thumb that starts on the left edge and slides up to see more of the route has to lift and start again farther in. A sideways drag on that strip still turns back to the numbers. Smallest fix: capture only after the drag is clearly horizontal; if the first move is vertical, release the strip and send that same pointer sequence to the map underneath. `touch-action: pan-y` alone will not pan MapLibre.
