// PLAN 4.3: shared moves for specs that start a run (the live run screen, SPEC 12.2).
import { expect, type BrowserContext, type Locator, type Page } from '../fixtures';
import { simulateSafeAreas } from './layout';

/** The pocket mode explainer (shown once before the first run) counts as already seen. Call before goto. */
export async function pocketSeen(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('anygym.run.told.pocket', '1');
    } catch {
      // No storage yet on this document: the spec handles the sheet itself.
    }
  });
}

/** Presses a hold button for `ms` (a real press: pointer down, wait, pointer up). */
export async function holdFor(page: Page, button: Locator, ms: number) {
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

/** holdFor on a held page clock (holdClock): the hold's time is the page's own, moved by hand. */
export async function holdOnClock(page: Page, button: Locator, ms: number) {
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.runFor(ms);
  await page.mouse.up();
}

/** Location refused: every watch answers "denied" at once, as an iPhone with location off does. Call before goto. */
export async function locationOff(page: Page) {
  await page.addInitScript(() => {
    const geolocation = {
      watchPosition: (_ok: PositionCallback, fail: PositionErrorCallback) => (setTimeout(() => fail({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError), 0), 1),
      clearWatch: () => undefined,
      getCurrentPosition: () => undefined,
    };
    Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => geolocation });
    const status = { state: 'denied', addEventListener: () => undefined, removeEventListener: () => undefined };
    Object.defineProperty(Navigator.prototype, 'permissions', { configurable: true, get: () => ({ query: () => Promise.resolve(status) }) });
  });
}

type HeldGps = { __geo: { ok: PositionCallback[]; fail: PositionErrorCallback[]; cleared: number[] } };

/** Location allowed, and a watch that answers only when the test says so (failWatches, fixOnNewest). Call before goto. */
export async function heldGps(page: Page) {
  await page.addInitScript(() => {
    const g: HeldGps['__geo'] = { ok: [], fail: [], cleared: [] };
    (window as unknown as HeldGps).__geo = g;
    const geolocation = {
      watchPosition: (ok: PositionCallback, fail: PositionErrorCallback) => (g.ok.push(ok), g.fail.push(fail), g.ok.length),
      clearWatch: (id: number) => void g.cleared.push(id),
      getCurrentPosition: () => undefined,
    };
    Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => geolocation });
    const status = { state: 'granted', addEventListener: () => undefined, removeEventListener: () => undefined };
    Object.defineProperty(Navigator.prototype, 'permissions', { configurable: true, get: () => ({ query: () => Promise.resolve(status) }) });
  });
}
export const watches = (page: Page) => page.evaluate(() => (window as unknown as HeldGps).__geo.ok.length);
/** Every watch fails: 1 location refused, 2 no position, 3 timed out. */
export const failWatches = (page: Page, code: 1 | 2 | 3) =>
  page.evaluate((c) => (window as unknown as HeldGps).__geo.fail.forEach((f) => f({ code: c, message: 'test', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError)), code);
/** The newest watch reports a position `north` meters up from PARK, now. */
export const fixOnNewest = (page: Page, north = 0, accuracy = 8) =>
  page.evaluate(
    ([latitude, longitude, acc]) => {
      const g = (window as unknown as HeldGps).__geo;
      g.ok[g.ok.length - 1]!({ coords: { latitude, longitude, accuracy: acc }, timestamp: Date.now() } as GeolocationPosition);
    },
    [PARK.latitude + north / M_PER_DEG, PARK.longitude, accuracy] as const,
  );

/** Ends the live run with the one second hold and throws the (empty) run away: back on the start screen. */
export async function endAndDiscard(page: Page) {
  await holdFor(page, page.getByTestId('live-end'), 1250);
  await expect(page.getByTestId('run-summary')).toBeVisible();
  await page.getByTestId('summary-discard').tap();
  await expect(page.getByTestId('run-summary')).toBeHidden();
  await expect(page.getByTestId('run-start')).toBeVisible();
}

// PLAN 4.3, shared with 4.4: a synthetic run. The phone's position is Playwright's, stepped along a
// straight route north from PARK; the clock is page.clock, moved by hand between positions.
export const PARK = { latitude: 40.7812, longitude: -73.9665 };
/** Meters per degree of latitude (the same earth radius as lib/gps). */
export const M_PER_DEG = (6_371_008.8 * Math.PI) / 180;
export const T0 = new Date('2026-06-01T08:00:00Z');
export const SPEED = 3;

/** A finished run row (the runs table) going north from PARK, `meters` long, at 3 m/s with a position every 5 s. */
export function runRow(id: string, meters: number, startedAt: number) {
  const steps = Math.max(1, Math.round(meters / 15));
  const points = Array.from({ length: steps + 1 }, (_, i) => [PARK.latitude + (i * (meters / steps)) / M_PER_DEG, PARK.longitude, startedAt + i * 5000, 5]);
  const movingSec = steps * 5;
  return { id, startedAt, endedAt: startedAt + movingSec * 1000, type: 'free', movingSec, elapsedSec: movingSec, distanceM: meters, points, gaps: [], splits: [], splitUnit: 'km', timedM: meters };
}

export type Runner = { page: Page; context: BrowserContext; north: number };
export const live = (page: Page) => page.getByTestId('live-run');

/** Reports one position `north` meters up the route and waits until the run has taken it. */
export async function fix(r: Runner, accuracy = 5) {
  const before = await live(r.page).getAttribute('data-fix');
  await r.context.setGeolocation({ latitude: PARK.latitude + r.north / M_PER_DEG, longitude: PARK.longitude, accuracy });
  await expect.poll(() => live(r.page).getAttribute('data-fix'), { message: 'the position reached the run' }).not.toBe(before);
}
/** `steps` positions, `stepSec` apart on the clock, at 3 m/s (or standing with speed 0). */
export async function move(r: Runner, steps: number, stepSec = 5, speed = SPEED) {
  for (let i = 0; i < steps; i++) {
    await r.page.clock.runFor(stepSec * 1000);
    r.north += speed * stepSec;
    await fix(r);
  }
}
/** The clock moved the screen into pocket mode: one tap wakes it. */
export async function wake(page: Page) {
  if ((await live(page).getAttribute('data-dim')) === 'lit') return;
  await page.getByTestId('live-dim').tap({ force: true });
  await expect(live(page)).toHaveAttribute('data-dim', 'lit');
}

/** Pocket mode came on (10 s with no touch): one tap wakes it; its fade runs on the held clock. */
export async function wakeHeld(page: Page) {
  if ((await live(page).getAttribute('data-dim')) === 'lit') return;
  await page.getByTestId('live-dim').tap({ force: true });
  await page.clock.runFor(600);
  await expect(live(page)).toHaveAttribute('data-dim', 'lit');
}

export async function openRun(page: Page, context: BrowserContext, opts: { pocket?: boolean; wake?: 'stub' | 'none' } = {}) {
  await simulateSafeAreas(page);
  if (!opts.pocket) await pocketSeen(page);
  await page.addInitScript((mode) => {
    const w = window as unknown as { __wakeAsks: number };
    w.__wakeAsks = 0;
    const lock = mode === 'none' ? undefined : { request: () => (w.__wakeAsks++, Promise.resolve({ released: false, release: () => Promise.resolve(), addEventListener: () => undefined })) };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: lock });
  }, opts.wake ?? 'stub');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ ...PARK, accuracy: 5 });
  await page.clock.install({ time: T0 });
  await page.goto('./#/run');
  await expect(page.getByRole('heading', { level: 1, name: 'Run With Me' })).toBeVisible();
}

/** The mocked phone reports only when its position is set: set it (again) so the new watch hears it. */
export async function firstFix(page: Page, context: BrowserContext) {
  await expect(async () => {
    await context.setGeolocation({ ...PARK, accuracy: 5 });
    await expect(live(page)).not.toHaveAttribute('data-fix', '', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}

export async function startRun(page: Page, context: BrowserContext, opts: Parameters<typeof openRun>[2] = {}): Promise<Runner> {
  await openRun(page, context, opts);
  await page.getByTestId('run-start').tap();
  await expect(live(page)).toBeVisible({ timeout: 8000 });
  await firstFix(page, context);
  return { page, context, north: 0 };
}


/**
 * Stops the page's clock where it is (within 50 ms): from here on only runFor moves it.
 * PLAN FL1: the page's time is read in one round trip and paused in a second. On a loaded machine
 * more than 50 ms of real time can pass between the two, and Playwright then refuses to pause in
 * the past ("Cannot fast-forward to the past"; about 1 run in 17). Read the time again and pause
 * again: the clock is still held at most 50 ms ahead of where the page was. Any other error throws.
 */
export async function holdClock(page: Page, tries = 5) {
  for (let i = 1; ; i++) {
    const now = await page.evaluate(() => Date.now());
    try {
      return await page.clock.pauseAt(now + 50);
    } catch (e) {
      if (i >= tries || !/Cannot fast-forward to the past/.test(String(e))) throw e;
    }
  }
}
