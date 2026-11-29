STATUS: HANDLED Nov 29: reviewed, MERGE AFTER FIXES: bound each loop by a fixed number of actions (about 40), not by wall clock (Date.now() + 90 s makes the run differ each time despite the seed); replace waitForTimeout sleeps with expect.poll; keep the WebKit skip with its reason in a comment.
# Codex tests job T11monkey on codex-build-T11monkey-1129-0153 ( 1 file changed, 124 insertions(+))

Added [tests/codex-monkey-run.spec.ts](/Users/rabah/projects/anygym-codex-build2/tests/codex-monkey-run.spec.ts) with seeded 90-second cases for the Run start screen and a live run with simulated GPS. On Android, they exercise native touch swipes, check wheel scrolling or live-page changes, then lock, unlock, pause, and end the run through the UI. The shared fixture checks for console errors.

The final phone run reported **6 passed and 8 skipped**. The skips are the iPhone and 320-floor WebKit cases: the installed Playwright WebKit API does not expose native touch-move input. **iPhone swipe coverage remains incomplete.**

No unit tests were added, so there were no new Vitest cases to run. Nothing was committed.
## Checks
Phone tests run by the helper: tests/codex-monkey-run.spec.ts
  8 skipped
  6 passed (4.6m)

Failures (first lines of each):
