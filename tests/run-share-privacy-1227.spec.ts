import { expect, test, type Page } from './fixtures';
import { M_PER_DEG, PARK, runRow } from './helpers/run';
import { stubTiles } from './helpers/tiles';
import { dbAll, dbPut } from './workout-helpers';

// SPEC 12.9: the first and last 200 m stay off the share card while "Hide start and end" is on. The
// picture handed to the phone always matches the switch on screen: none is shared while it is being
// made, and none when it could not be made. The share sheet is a stub that keeps the bytes it got.

test.use({ serviceWorkers: 'block', locale: 'en-GB' });

type Hooks = {
  /** What the share sheet was handed, one hash per file. */
  __shared: string[];
  /** `hold` keeps every picture unfinished until __release; `null` and `throw` are two ways it can fail. */
  __pictures: 'normal' | 'hold' | 'null' | 'throw';
  __release: () => void;
};

const go = (page: Page) => page.getByTestId('run-share-go');
const hide = (page: Page) => page.getByRole('switch', { name: /Hide start and end/ });
/** The row is what takes the tap, as for a finger: the switch itself is one hidden pixel. */
const flip = (page: Page) => page.getByTestId('run-share-sheet').getByText('Hide start and end', { exact: true }).tap();
const status = (page: Page) => page.getByTestId('run-share-status');
const shared = (page: Page) => page.evaluate(() => (window as unknown as Hooks).__shared);
const pictures = (page: Page, mode: Hooks['__pictures']) => page.evaluate((m) => void ((window as unknown as Hooks).__pictures = m), mode);
const release = (page: Page) => page.evaluate(() => (window as unknown as Hooks).__release());

/** A 2 km run whose first and last 150 m go east, so the trimmed line has another shape than the full one. */
function bentRun() {
  const row = runRow('share-run', 2000, Date.now() - 86_400_000);
  const n = row.points.length;
  const east = 15 / M_PER_DEG / Math.cos((PARK.latitude * Math.PI) / 180);
  row.points = row.points.map((p, i) => [p[0]!, p[1]! + east * (Math.min(i, 10) + Math.max(0, i - (n - 11))), p[2]!, p[3]!]);
  return row;
}

async function openRun(page: Page) {
  await stubTiles(page);
  await page.addInitScript(() => {
    const w = window as unknown as Hooks;
    const held: Array<() => void> = [];
    w.__shared = [];
    w.__pictures = 'normal';
    w.__release = () => {
      w.__pictures = 'normal';
      held.splice(0).forEach((f) => f());
    };
    const toBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (cb, ...rest) {
      if (w.__pictures === 'throw') throw new Error('no picture');
      if (w.__pictures === 'null') return void setTimeout(() => cb(null), 0);
      if (w.__pictures === 'hold') return void held.push(() => toBlob.call(this, cb, ...rest));
      return toBlob.call(this, cb, ...rest);
    };
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d: { files: File[] }) => {
        for (const f of d.files) {
          const at = w.__shared.push('reading') - 1;
          w.__shared[at] = [...new Uint8Array(await f.arrayBuffer())].reduce((h, b) => (Math.imul(h, 31) + b) | 0, 7) + `:${f.size}`;
        }
      },
    });
  });
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  await dbPut(page, { runs: [bentRun()] });
  await page.goto('./#/history/run/share-run');
  await expect(page.getByTestId('run-share-card')).toBeVisible();
}

/** Shares what is ready now and returns its hash. */
async function shareNow(page: Page): Promise<string> {
  const before = (await shared(page)).length;
  await expect(go(page)).toBeEnabled();
  await go(page).tap();
  await expect.poll(async () => (await shared(page))[before] ?? 'reading').not.toBe('reading');
  return (await shared(page))[before]!;
}

test.describe('the run picture always matches "Hide start and end"', () => {
  test('a tap on Share right behind the switch never sends the full route', async ({ page }) => {
    await openRun(page);
    await page.getByTestId('run-share-card').tap();
    await expect(hide(page)).toBeChecked();
    const trimmed = await shareNow(page);
    await flip(page);
    await expect(hide(page)).not.toBeChecked();
    const full = await shareNow(page);
    expect(full, 'the two pictures differ').not.toBe(trimmed);

    // The switch goes back on, and Share is tapped the moment the screen says "on": before anything else runs.
    const seen = await page.evaluate(() => {
      const sw = document.querySelector<HTMLInputElement>('[data-testid="run-share-sheet"] [role="switch"]')!;
      const share = document.querySelector<HTMLButtonElement>('[data-testid="run-share-go"]')!;
      sw.click();
      const now = { hidden: sw.getAttribute('aria-checked'), shareOff: share.disabled };
      share.click();
      return now;
    });
    await expect(go(page)).toBeEnabled();
    await page.waitForTimeout(300); // time for a wrongly shared file to be read
    expect((await shared(page)).slice(2), 'the full route was not shared').not.toContain(full);
    expect((await shared(page)).slice(2), 'nothing was shared by that tap').toEqual([]);
    expect(seen).toEqual({ hidden: 'true', shareOff: true });
    expect(await shareNow(page), 'and the next picture is the trimmed one').toBe(trimmed);
  });

  test('Share waits, and says so, until the picture for this switch is made', async ({ page }) => {
    await openRun(page);
    await pictures(page, 'hold');
    await page.getByTestId('run-share-card').tap();
    // The first opening: hidden by default, nothing to share yet.
    await expect(hide(page)).toBeChecked();
    const waiting = async () => {
      await expect(go(page)).toBeDisabled();
      await expect(go(page)).toHaveAttribute('aria-busy', 'true');
      await expect(go(page).locator('[data-busy-bar]')).toBeVisible();
      await expect(status(page)).toHaveText('Making the picture');
      await go(page).tap({ force: true });
      expect(await shared(page)).toEqual([]);
    };
    await waiting();
    // Off and on again while no picture is done: three are under way, only the last may be used.
    await flip(page);
    await expect(hide(page)).not.toBeChecked();
    await waiting();
    await flip(page);
    await expect(hide(page)).toBeChecked();
    await waiting();
    await release(page);
    const first = await shareNow(page);
    await expect(status(page)).toHaveText('');
    await expect(go(page)).not.toHaveAttribute('aria-busy', 'true');

    // The full picture is ready, then the switch goes on with the next one held: the full one is out of reach.
    await flip(page);
    const full = await shareNow(page);
    expect(full).not.toBe(first);
    await pictures(page, 'hold');
    await flip(page);
    await expect(go(page)).toBeDisabled();
    await go(page).tap({ force: true });
    expect(await shared(page)).toEqual([first, full]);
    await release(page);
    expect(await shareNow(page)).toBe(first);
  });

  for (const how of ['null', 'throw'] as const) {
    test(`a picture that cannot be made says so and shares nothing (${how})`, async ({ page }) => {
      await openRun(page);
      await page.getByTestId('run-share-card').tap();
      await flip(page);
      const full = await shareNow(page);
      await pictures(page, how);
      await flip(page);
      await expect(status(page)).toHaveText('Picture not made. Nothing was shared.');
      await expect(status(page)).toBeVisible();
      await expect(go(page)).toHaveText('Try again');
      await page.screenshot({ path: test.info().outputPath('failed.png') });
      await go(page).tap();
      await expect(status(page)).toHaveText('Picture not made. Nothing was shared.');
      expect(await shared(page)).toEqual([full]);
      await pictures(page, 'normal');
      await go(page).tap();
      await expect(go(page)).toHaveText('Share');
      expect(await shared(page), 'trying again makes the picture, it does not share it').toEqual([full]);
      expect(await shareNow(page)).not.toBe(full);
    });
  }
});
