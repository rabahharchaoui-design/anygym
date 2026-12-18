// PLAN MP1 (the owner's request of Dec 15): app-wide motion polish, with numbers. For the main screen changes the
// page records every animation it starts (tests/helpers/motionProbe.ts) and checks: the motion.ts
// token it runs, that it animates only transform and opacity, that the whole change is under 350 ms
// and settles inside 400 ms, the entrance stagger (30 to 50 ms apart, done under 400 ms), the 0.97
// press, and with Reduce Motion: nothing moves, the end state is there at once, navigation still works,
// and the pulls that close a sheet or the demo viewer still close them (open bugs, Dec 15).
// No sleeps: every wait is on a state or on the recorder's own end.
import { expect, test, type Locator, type Page } from './fixtures';
import { idleFrames } from './helpers/frames';
import { longest, offCompositor, probe, type Probe } from './helpers/motionProbe';
import { mouseFlick } from './helpers/touch';
import { openDemoViewer } from './helpers/demo';
import { bar185, navIdle, quickWith, seedFinished } from './workout-helpers';

const PHONES = ['iPhone 15', 'iPhone SE'];
const PUSH_CURVE = 'cubic-bezier(0.2, 0, 0, 1)';
const SQUAT = 'barbell-back-squat';
test.beforeEach(() => test.skip(!PHONES.includes(test.info().project.name), 'MP1 motion numbers are measured on iPhone 15 and iPhone SE'));
test.beforeEach(() => test.setTimeout(90_000));

const tab = (page: Page, label: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label });
const root = (p: Probe) => p.anims.filter((a) => /view-transition-(old|new)\(root\)/.test(a.pseudo ?? ''));
/** The entrance: WAAPI rises on the arriving screen's blocks (not the view transition, not the tab layer). */
const entrance = (p: Probe) => p.anims.filter((a) => a.kind === 'Animation' && !a.pseudo && a.props.includes('transform') && a.props.includes('opacity') && a.duration === 200);
/** From the first animation's start to the page at rest. */
const settleSpan = (p: Probe) => p.settledAt - Math.min(...p.anims.map((a) => a.seenAt));

/** History with one finished workout, the tab open and still. */
async function onHistory(page: Page) {
  await page.goto('./');
  await seedFinished(page, { [SQUAT]: [{ reps: 10, load: bar185 }] });
  await tab(page, 'History').tap();
  await expect(page.getByTestId('history-row').first()).toBeVisible();
  await navIdle(page);
}

/** The arriving screen's rows: rises 10 px in a stagger. */
async function pushIntoWorkout(page: Page): Promise<Probe> {
  const done = await probe(page, 800);
  await page.getByTestId('history-row').first().tap();
  await expect(page).toHaveURL(/#\/history\/[^/]+$/);
  return done();
}

test.describe('MP1 screen changes', () => {
  test('push: 220 ms on the push curve, transform and opacity only, under 350 ms; the blocks stagger in under 400 ms', async ({ page }) => {
    const idle = await (async () => (await onHistory(page), idleFrames(page, 400)))();
    const p = await pushIntoWorkout(page);
    const vt = root(p);
    expect(vt.length, JSON.stringify(p.anims)).toBeGreaterThanOrEqual(2);
    for (const a of vt) {
      expect(a.duration, a.pseudo!).toBe(220);
      expect(a.easing, a.pseudo!).toBe(PUSH_CURVE);
    }
    expect(offCompositor(p)).toEqual([]);
    expect(longest(p)).toBeLessThan(350);
    if (!idle.slow) expect(settleSpan(p)).toBeLessThan(400);
    // The staggered entrance: 40 ms apart, rising 10 px, the last one done by 320 ms.
    const rise = entrance(p);
    expect(rise.length, JSON.stringify(p.anims.map((a) => [a.target, a.duration, a.delay]))).toBeGreaterThanOrEqual(2);
    const delays = [...new Set(rise.map((a) => a.delay))].sort((a, b) => a - b);
    expect(delays[0]).toBe(0);
    for (let i = 1; i < delays.length; i++) {
      expect(delays[i]! - delays[i - 1]!).toBeGreaterThanOrEqual(30);
      expect(delays[i]! - delays[i - 1]!).toBeLessThanOrEqual(50);
    }
    expect(Math.max(...rise.map((a) => a.end))).toBeLessThan(400);
  });

  test('Back plays the reverse (pop), 220 ms, no entrance replay', async ({ page }) => {
    await onHistory(page);
    await pushIntoWorkout(page);
    await navIdle(page);
    const done = await probe(page, 700);
    await page.locator('[aria-label^="Back"]').locator('visible=true').first().tap();
    await expect(page).toHaveURL(/#\/history$/);
    const p = await done();
    const vt = root(p);
    expect(vt.map((a) => a.name).sort(), JSON.stringify(vt)).toEqual(['vt-pop-new', 'vt-pop-old']);
    for (const a of vt) expect(a.duration).toBe(220);
    expect(offCompositor(p)).toEqual([]);
    expect(entrance(p)).toEqual([]);
    expect(longest(p)).toBeLessThan(350);
  });

  test('tab switch: a crossfade with a small rise, the bar stays, under 350 ms', async ({ page }) => {
    await page.goto('./');
    await expect(tab(page, 'Plan')).toBeVisible();
    await navIdle(page);
    const done = await probe(page, 600);
    await tab(page, 'Plan').tap();
    await expect(page).toHaveURL(/#\/plans$/);
    const p = await done();
    expect(p.anims.length).toBeGreaterThan(0);
    expect(root(p)).toEqual([]);
    expect(offCompositor(p)).toEqual([]);
    expect(longest(p)).toBeLessThan(350);
  });
});

test.describe('MP1 press', () => {
  /** The scale on the very first frame of a press (no transition going in), then back after release. */
  async function pressScale(page: Page, target: Locator) {
    // Right after a screen change the arrival guard takes the stray second tap of a double tap (PLAN 4.4a).
    await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
    // In the middle of the screen, clear of the floating tab bar (History's charts push its rows down).
    await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const box = (await target.boundingBox())!;
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('a, button, [role="button"]')?.getAttribute('data-testid'), [box.x + box.width / 2, box.y + box.height / 2])).toBe(await target.getAttribute('data-testid'));
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    // Read on the next drawn frame (:active is applied after the pointerdown itself): the press has no
    // transition going in, so that first frame is already at its final scale.
    const scale = await target.evaluate(
      (el) =>
        new Promise<number>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const m = getComputedStyle(el).transform;
              resolve(m === 'none' ? 1 : new DOMMatrix(m).a);
            }),
          ),
        ),
    );
    // Released off the control: a press that moves away does not act.
    await page.mouse.move(2, 2);
    await page.mouse.up();
    return scale;
  }

  test('rows, links and buttons scale to 0.97 on the first frame of a press', async ({ page }) => {
    await onHistory(page);
    expect(await pressScale(page, page.getByTestId('history-row').first())).toBeCloseTo(0.97, 3);
    await tab(page, 'You').tap();
    await navIdle(page);
    expect(await pressScale(page, page.getByTestId('settings-gyms'))).toBeCloseTo(0.97, 3);
  });

  test('Reduce Motion: a press only dims, nothing scales', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await onHistory(page);
    expect(await pressScale(page, page.getByTestId('history-row').first())).toBe(1);
  });
});

test.describe('MP1 Reduce Motion', () => {
  test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

  test('push and Back still work; only opacity changes, the new screen is there at once', async ({ page }) => {
    await onHistory(page);
    const p = await pushIntoWorkout(page);
    expect(p.anims.flatMap((a) => a.props.filter((x) => x !== 'opacity').map((x) => `${a.pseudo ?? a.target}: ${x}`))).toEqual([]);
    expect(entrance(p)).toEqual([]);
    expect(longest(p)).toBeLessThan(350);
    await expect(page.locator('[aria-label^="Back"]').locator('visible=true').first()).toBeVisible();
    await page.locator('[aria-label^="Back"]').locator('visible=true').first().tap();
    await expect(page).toHaveURL(/#\/history$/);
    await expect(page.getByTestId('history-row').first()).toBeVisible();
    await tab(page, 'Today').tap();
    await expect(page).toHaveURL(/#\/$/);
  });

  test('a pull on a sheet grabber still closes it (the sheet never follows the finger)', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: /Quick workout/ }).tap();
    await expect(page).toHaveURL(/#\/workout\//);
    const sheet = page.getByRole('dialog', { name: 'Add exercise' });
    // A new Quick workout opens its picker by itself, a moment after the workout shows.
    const add = page.getByRole('button', { name: '+ Add exercise' });
    await expect(sheet.or(add).first()).toBeVisible();
    if (!(await sheet.isVisible())) await add.tap();
    await expect(sheet).toBeVisible();
    const grabber = sheet.getByRole('button', { name: 'Close', exact: true });
    await expect(page.getByTestId('arrival-guard')).toHaveCount(0);
    await expect(sheet).toHaveAttribute('data-state', 'open');
    const box = (await grabber.boundingBox())!;
    const top = (await sheet.boundingBox())!.y;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 150, { steps: 5 });
    // Mid pull: the sheet has not moved (Reduce Motion), the finger is still down.
    expect((await sheet.boundingBox())!.y).toBeCloseTo(top, 0);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 360, { steps: 5 });
    await page.mouse.up();
    await expect(sheet).toHaveCount(0);
  });

  test('a swipe down on the demo photo still closes the viewer', async ({ page }) => {
    await page.goto('./');
    await seedFinished(page, { [SQUAT]: [{ reps: 10, load: bar185 }] });
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    const viewer = await openDemoViewer(page, 'Barbell Back Squat');
    const stage = viewer.locator(':scope > div').first();
    const box = (await stage.boundingBox())!;
    await mouseFlick(page, box.x + box.width / 2, box.y + box.height / 2, 0, 260, 8);
    await expect(viewer).toHaveCount(0);
  });
});
