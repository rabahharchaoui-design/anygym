// A finger that slides off a plate in the tray has given up on it: nothing may go on the bar. A touch keeps its
// pointer with the plate it went down on (implicit capture), so the plate never hears a pointerleave: its long
// press ran on under the abandoned finger and put two plates on each side.
import { expect, test, type Page } from './fixtures';
import { captureMouse, mouseDrag, otherFinger, wobbleTap } from './helpers/pressHold';
import { stillBox } from './helpers/touch';
import { touchSwipe } from './helpers/touchSwipe';
import { checkNext, dbAll, exerciseView, loggedRows, pagePast, quickWith } from './workout-helpers';

const LONG = 600; // the long press is 400 ms
const plate = (page: Page, w: string) => page.getByRole('button', { name: `Add ${w} lb plate to each side`, exact: true });
const math = (page: Page) => page.getByTestId('plate-total');
const EMPTY = '45 bar = 45 lb';

/** Where the 45 lies now, brought into view and at rest. */
const trayPlate = async (page: Page) => {
  await plate(page, '45').scrollIntoViewIfNeeded();
  const b = await stillBox(plate(page, '45'));
  return { ...b, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
};

const openTray = async (page: Page) => {
  await page.goto('./?dev#/dev/plates');
  await expect(math(page)).toHaveAttribute('data-math', EMPTY);
  return trayPlate(page);
};

for (const [way, dx, dy] of [['down', 0, 1.2], ['up', 0, -1.2], ['sideways', 1.6, 0]] as const) {
  test(`a finger that slides ${way} off a plate and rests there adds nothing @matrix`, async ({ page }) => {
    const b = await openTray(page);
    await touchSwipe(page, { x: b.cx, y: b.cy, dx: dx * b.width, dy: dy * b.height, stepMs: 20, restMs: LONG, captured: true });
    await expect(math(page)).toHaveAttribute('data-math', EMPTY);
    // The next tap counts as ever.
    await plate(page, '45').tap();
    await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
  });
}

test('a quick drag that starts on a plate adds nothing, and its own click neither', async ({ page }) => {
  const b = await openTray(page);
  await touchSwipe(page, { x: b.cx, y: b.cy, dx: 0, dy: -b.height * 2, captured: true });
  await pagePast(page, LONG);
  await expect(math(page)).toHaveAttribute('data-math', EMPTY);
  // The click a captured drag brings goes to the plate it began on, though it ended off it.
  await captureMouse(page);
  await mouseDrag(page, b.cx, b.cy, [0, b.height * 1.2]);
  await pagePast(page, LONG);
  await expect(math(page)).toHaveAttribute('data-math', EMPTY);
  // A click with no finger behind it (VoiceOver, a keyboard) right after is a new press.
  await plate(page, '45').focus();
  await page.keyboard.press('Enter');
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
});

test('a still finger: a tap adds one a side, also when it wobbles, and a hold adds two @matrix', async ({ page }) => {
  const b = await openTray(page);
  await captureMouse(page);
  await wobbleTap(page, b.cx, b.cy, 4, 5);
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
  await touchSwipe(page, { x: b.cx, y: b.cy, dx: 3, dy: 3, steps: 2, restMs: LONG, captured: true });
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × (45 + 45 + 45) = 315 lb');
});

for (const dx of [11, 13]) {
  test(`a tap that wobbles ${dx} px inside the plate counts once @matrix`, async ({ page }) => {
    const b = await openTray(page);
    await captureMouse(page);
    await wobbleTap(page, b.cx, b.cy, dx);
    await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
    await pagePast(page, LONG);
    await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
  });
}

test('a slow tap that wobbles 11 px, any way, is not taken for a scroll: it counts once @matrix', async ({ page }) => {
  await openTray(page);
  await captureMouse(page);
  for (const [dx, dy] of [[11, 0], [0, 11], [0, -11]] as const) {
    // Looked up each time: Playwright's own tap on Clear, still springing, may scroll a short page (320 x 568).
    const b = await trayPlate(page);
    // The wobble ends inside the plate on every phone: a finger that leaves it rightly adds nothing.
    expect(Math.min(b.width, b.height) / 2).toBeGreaterThan(11);
    await wobbleTap(page, b.cx, b.cy, dx, dy, 60);
    await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
    await page.getByRole('button', { name: 'Clear' }).tap();
    await expect(math(page)).toHaveAttribute('data-math', EMPTY);
  }
});

test('a finger that leaves the plate, rests and comes back counts once: never the two of a hold @matrix', async ({ page }) => {
  const b = await openTray(page);
  await captureMouse(page);
  await page.mouse.move(b.cx, b.cy);
  await page.mouse.down();
  await page.mouse.move(b.cx, b.cy + b.height * 1.2, { steps: 3 });
  await page.mouse.move(b.cx, b.cy, { steps: 3 });
  await pagePast(page, LONG);
  await expect(math(page)).toHaveAttribute('data-math', EMPTY);
  await page.mouse.up();
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
});

test('after the hold added its two, sliding inside the plate and lifting adds nothing more @matrix', async ({ page }) => {
  const b = await openTray(page);
  await captureMouse(page);
  await page.mouse.move(b.cx, b.cy);
  await page.mouse.down();
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × (45 + 45) = 225 lb');
  await page.mouse.move(b.cx + 13, b.cy, { steps: 3 });
  await page.mouse.up();
  await pagePast(page, LONG);
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × (45 + 45) = 225 lb');
});

test('another finger moving or lifting on the plate changes nothing for the one that holds it @matrix', async ({ page }) => {
  const b = await openTray(page);
  await captureMouse(page);
  await otherFinger(plate(page, '45'), 'pointerdown');
  await page.mouse.move(b.cx, b.cy);
  await page.mouse.down();
  await otherFinger(plate(page, '45'), 'pointermove', 60);
  await otherFinger(plate(page, '45'), 'pointerup', 60);
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × (45 + 45) = 225 lb');
  await page.mouse.up();
});

test('one tap on the very edge of a plate never adds two a side', async ({ page }) => {
  // WebKit sends the lift of such a tap to the element beside the plate, which never hears of it.
  const b = await openTray(page);
  await page.touchscreen.tap(b.cx, b.y + b.height - 0.5);
  await pagePast(page, LONG);
  await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
});

test('in a workout: a slide off a plate changes neither the shown weight nor the saved set', async ({ page }) => {
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await view.getByTestId('weight-cell').first().tap();
  const picker = page.getByRole('dialog', { name: 'Pick the weight', exact: true });
  await plate(page, '45').tap();
  await expect(math(page)).toHaveText('135lb');
  const b = await stillBox(plate(page, '25'));
  for (const dy of [b.height * 1.2, -b.height * 1.2]) {
    await touchSwipe(page, { x: b.x + b.width / 2, y: b.y + b.height / 2, dx: 0, dy, stepMs: 20, restMs: LONG, captured: true });
    await expect(math(page)).toHaveAttribute('data-math', '45 bar + 2 × 45 = 135 lb');
  }
  await picker.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(picker).toHaveCount(0);
  await expect(view.getByTestId('weight-cell').first()).toContainText('135');
  await checkNext(page, view, 1);
  await expect(loggedRows(view)).toHaveCount(1);
  const saved = await dbAll<{ load?: { total?: number; perSide?: number[] } }>(page, 'sets');
  expect(saved.map((s) => s.load)).toEqual([expect.objectContaining({ total: 135, perSide: [45] })]);
});
