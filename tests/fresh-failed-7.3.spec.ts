// PLAN 7.3, Grok PWA audit Dec 19 (MAJOR): the muscle drawings are their own file. When it cannot
// load (no signal before the app was saved), "Worked lately" shows its words with two empty body
// slots of the drawings' size, and stays: no loop between waiting and failed that removes the card
// and brings it back. The service worker is off so the blocked file is really blocked.
import { allowConsoleErrors, expect, test } from './fixtures';
import { bar185, seedFinished } from './workout-helpers';

test.use({ serviceWorkers: 'block' });

test('@matrix the drawings cannot load: Worked lately stays up with its words and two empty slots, unchanged', async ({ page }) => {
  allowConsoleErrors(/assets\/FreshBody-[^ ]+\.js/);
  // Blocked from the first load: WebKit would answer a reload from the copy the first load kept.
  await page.route(/\/assets\/FreshBody-[^/]+\.js$/, (route) => route.abort('internetdisconnected'));
  await page.goto('./');
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 8, load: bar185 }, { reps: 8, load: bar185 }, { reps: 8, load: bar185 }] }, 1);
  await page.reload();
  const card = page.getByTestId('fresh-muscles');
  await expect(card).toBeVisible();
  await expect(card.getByTestId('fresh-names')).toBeVisible();
  const slots = card.getByTestId('fresh-body-missing');
  await expect(slots).toHaveCount(2);
  // Each empty slot holds the drawing's room: half as wide as tall (Fresh.module.css .svg, 1 / 2).
  for (const box of [await slots.nth(0).boundingBox(), await slots.nth(1).boundingBox()]) {
    expect(box!.width).toBeGreaterThan(20);
    expect(box!.height / box!.width).toBeCloseTo(2, 1);
  }
  // Two seconds: the card is never taken out and put back (the same element throughout, no removal
  // seen by a MutationObserver), and every frame shows it with the same height and words.
  const watch = await page.evaluate(
    () =>
      new Promise<{ frames: Array<{ same: boolean; h: number; text: string }>; removed: number }>((resolve) => {
        const first = document.querySelector<HTMLElement>('[data-testid="fresh-muscles"]')!;
        let removed = 0;
        const mo = new MutationObserver((list) => {
          for (const m of list) for (const n of m.removedNodes) if (n === first || (n instanceof Element && n.querySelector('[data-testid="fresh-muscles"]'))) removed++;
        });
        mo.observe(document.body, { childList: true, subtree: true });
        const frames: Array<{ same: boolean; h: number; text: string }> = [];
        const t0 = performance.now();
        const tick = () => {
          const el = document.querySelector<HTMLElement>('[data-testid="fresh-muscles"]');
          frames.push({ same: el === first && first.isConnected, h: el ? el.getBoundingClientRect().height : 0, text: el?.innerText ?? '' });
          if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
          else {
            mo.disconnect();
            resolve({ frames, removed });
          }
        };
        requestAnimationFrame(tick);
      }),
  );
  expect(watch.frames.length).toBeGreaterThan(10);
  expect(watch.removed, 'times the card was taken out').toBe(0);
  expect(watch.frames.filter((f) => !f.same).length, 'frames without the same card').toBe(0);
  expect(new Set(watch.frames.map((f) => Math.round(f.h))).size, 'card heights seen').toBe(1);
  expect(new Set(watch.frames.map((f) => f.text)).size, 'card texts seen').toBe(1);
  await expect(page.getByTestId('app-error')).toHaveCount(0);
});
