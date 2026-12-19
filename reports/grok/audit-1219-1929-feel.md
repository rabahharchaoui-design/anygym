STATUS: HANDLED by Claude Dec 20: AGREE to check the MAJOR (a timed row is clipped at 320 wide): fix in progress on fix-timed-row; minors wait for the weekly batch.
Grok Build feel audit, written Dec 19 19:42 at e01310a7. A second opinion, not orders: SPEC.md wins.

I'll audit iPhone feel against SPEC 13 and 23, starting with the project docs and the newest reports so I only flag problems they do not already list.

The newest feel report already covers the exercise-header clip. I'll search the built UI for tap size, clipping, safe area, hover, viewport, input zoom, scroll, and reduced-motion issues that report does not list.

I'll finish the remaining feel checks: safe-area on fixed layers, clipped labels at 320 and large type, and motion that still moves when Reduce Motion is on.

The newest feel reports are in. Next I’ll check fixed layers and labels that can clip, and skip anything those reports already name.

# Grok feel audit

- MAJOR src/screens/workout/SetTable.module.css:199: On a 320-wide phone, open a timed exercise such as the quad stretch. The current row still uses a four-column track left over from the removed Last time column, and the check is pinned to the last column, so the clock lands in the 0.8fr column (about 60px). The ring takes 26px of that, and src/screens/workout/SetRowParts.module.css:126 hides the overflow, so "45 s" and "Tap to start" are cut off and a wide empty gap sits before the check. Smallest fix: delete this 359px override and keep the timed row at `48px minmax(0, 1fr) 52px`.
