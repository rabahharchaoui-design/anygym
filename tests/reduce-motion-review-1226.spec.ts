// Reduce Motion (SPEC 13.2) in Quick's review list: a row does not follow its handle, a tap on the handle
// opens Move, and rows change place at once.
import { expect, test, type Page } from './fixtures';
import { card, pastIntake, pickTarget, waitForTargets } from './helpers/quick';
import { dragRowUp, reviewAtRest, reviewIds } from './helpers/reviewDrag';
import { watchErrors } from './workout-helpers';

const HOME = /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/;

async function openReview(page: Page) {
  await pastIntake(page);
  await page.goto('./#/quick?min=45');
  await waitForTargets(page);
  await pickTarget(page, 'chest');
  await expect(card(page)).toBeVisible();
  const ids = await reviewIds(page);
  expect(ids.length).toBeGreaterThanOrEqual(3);
  return ids;
}

test.describe('Reduce Motion on', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a Quick review row does not follow its handle; a tap opens Move and the rows change place at once', async ({ page }) => {
    const errors = watchErrors(page);
    const before = await openReview(page);
    const last = before.length - 1;
    const row = page.locator(`[data-testid="review-row"][data-exercise="${before[last]}"]`);
    const handle = row.getByTestId('review-handle');
    await handle.scrollIntoViewIfNeeded();
    await reviewAtRest(page);

    // The finger pulls the handle up past two rows: no row moves, in any frame.
    const moved = await handle.evaluate(async (el) => {
      const list = [...el.closest('li')!.parentElement!.children];
      const r = el.getBoundingClientRect();
      const seen = new Set<string>();
      const send = (type: string, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 38, pointerType: 'touch', isPrimary: true, clientX: r.x + r.width / 2, clientY: y, buttons: type === 'pointerup' ? 0 : 1, button: 0 }));
      let y = r.y + r.height / 2;
      send('pointerdown', y);
      for (let i = 0; i < 40; i++) {
        send('pointermove', (y -= 3));
        await new Promise((done) => requestAnimationFrame(done));
        for (const li of list) seen.add(getComputedStyle(li).transform);
      }
      send('pointerup', y);
      return [...seen];
    });
    for (const t of moved) expect(t).toMatch(HOME);
    expect(await reviewIds(page)).toEqual(before);

    // The handle's tap: Move up works, and no frame shows a row between two places.
    await handle.tap();
    await expect(page.getByTestId('move-sheet')).toBeVisible();
    await reviewAtRest(page);
    await row.evaluate((el) => {
      const list = el.parentElement!;
      const tops: number[] = [];
      Object.assign(window, { rowTops: tops });
      const look = () => {
        tops.push(Math.round(el.getBoundingClientRect().top - list.getBoundingClientRect().top));
        if (tops.length < 90) requestAnimationFrame(look);
      };
      look();
    });
    await page.getByTestId('move-up').tap();
    const after = [...before];
    after.splice(last - 1, 0, after.splice(last, 1)[0]!);
    await expect.poll(() => reviewIds(page)).toEqual(after);
    const tops = await page.waitForFunction(() => { const t = (window as unknown as { rowTops: number[] }).rowTops; return t.length >= 90 && t; }).then((h) => h.jsonValue() as Promise<number[]>);
    const [from, to] = [tops[0]!, tops[tops.length - 1]!];
    expect(from - to).toBeGreaterThan(20);
    expect(tops.filter((t) => Math.abs(t - from) > 1 && Math.abs(t - to) > 1), 'places between the old and the new one').toEqual([]);
    expect(errors).toEqual([]);
  });
});

test('Reduce Motion off: a Quick review row still drags by its handle', async ({ page }) => {
  const before = await openReview(page);
  const last = before[before.length - 1]!;
  await dragRowUp(page, last);
  await expect.poll(() => reviewIds(page)).toEqual([...before.slice(0, -2), last, before[before.length - 2]!]);
});
