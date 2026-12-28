// Open bug TF1 (first offline demo; SPEC 0.4, 4.3): the active gym's demos are saved for offline in the
// background (hooks/gymPhotoWarm.ts). A photo that failed is fetched again, another gym's set is saved
// after a switch, a demo that is not on the phone says so, and pictures cleared for room are never
// drawn from a remembered answer.
import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { openInfo } from './helpers/demo';
import { demosKept, keptPhotos, offlineReady, onMobileData } from './helpers/offline';
import { pastIntake } from './helpers/quick';
import { bar185, checkCurrent, dbAll, dbPut, exerciseView, loggedRows, quickWith, seedFinished, watchErrors } from './workout-helpers';

test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE'));
test.setTimeout(120_000);

test('a photo that failed to download is not counted as saved and is fetched again', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __asks: string[] };
    w.__asks = [];
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.includes('/ex/')) return real(input, init);
      w.__asks.push(url);
      const first = w.__asks.filter((u) => u === url).length === 1;
      return first && url.includes('/ex/Barbell_Squat/0.webp') ? new Response('', { status: 503 }) : real(input, init);
    };
  });
  await page.goto('./');
  const asks = () => page.evaluate(() => (window as unknown as { __asks: string[] }).__asks);
  // Its second frame comes after every exercise's first: by then the failed one is known to be missing.
  await expect.poll(() => keptPhotos(page), { timeout: 60_000 }).toContain('Barbell_Squat/1.webp');
  expect(await keptPhotos(page)).not.toContain('Barbell_Squat/0.webp');
  // Back online tries again once the round under way has ended.
  await expect
    .poll(async () => {
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
      return keptPhotos(page);
    }, { timeout: 60_000 })
    .toContain('Barbell_Squat/0.webp');
  const all = await asks();
  expect(all.filter((u) => u.includes('/Barbell_Squat/0.webp'))).toHaveLength(2);
  expect(new Set(all).size, 'no other photo was fetched twice').toBe(all.length - 1);
});

test('another gym: its demos are saved after the switch', async ({ page }) => {
  await pastIntake(page, []);
  const home = (await dbAll<{ id: string; createdAt: number }>(page, 'gyms'))[0]!;
  await dbPut(page, { gyms: [{ ...home, id: 'hotel', name: 'Hotel gym', type: 'hotel', isActive: false, equipment: ['dumbbells', 'adjustable_bench'], dumbbellRange: { min: 5, max: 50, step: 5 }, createdAt: home.createdAt + 1 }] });
  await page.reload();
  await demosKept(page, ['Pushups']);
  // Every first frame comes before any second one: this gym's list holds no dumbbell move.
  expect((await keptPhotos(page)).filter((p) => /Dumbbell|Barbell/.test(p))).toEqual([]);
  await page.getByTestId('tab-you').tap();
  await page.getByTestId('settings-gyms').tap();
  await page.getByTestId('gyms-row-hotel').tap();
  await page.getByRole('button', { name: /Make active/ }).tap();
  await demosKept(page, ['Dumbbell_Squat']);
  expect(await keptPhotos(page)).not.toContain('Barbell_Squat/0.webp');
});

test('a move approved on this phone gets its photos too', async ({ page }) => {
  await pastIntake(page, []);
  const move = (JSON.parse(readFileSync('data/catalog-candidates.json', 'utf8')) as { candidates: { id: string; ladder: boolean; requires: unknown[] }[] }).candidates.find((c) => c.ladder && !c.requires.length)!;
  await dbPut(page, { candidateReviews: [{ id: move.id, decision: 'approve', at: 1 }] });
  await page.reload();
  const kept = () =>
    page.evaluate(async () => ((await caches.has('candidate-photos')) ? (await (await caches.open('candidate-photos')).keys()).map((r) => new URL(r.url).pathname.split('/exc/')[1]!).sort() : []));
  await expect.poll(kept, { timeout: 60_000 }).toEqual([`${move.id}/0.webp`, `${move.id}/1.webp`]);
});

test('a Wi-Fi sign-in page kept as a photo earlier is fetched again by the background save', async ({ page }) => {
  await pastIntake(page, []);
  const move = (JSON.parse(readFileSync('data/catalog-candidates.json', 'utf8')) as { candidates: { id: string; ladder: boolean; requires: unknown[] }[] }).candidates.find((c) => c.ladder && !c.requires.length)!;
  await dbPut(page, { candidateReviews: [{ id: move.id, decision: 'approve', at: 1 }] });
  await page.reload();
  const kinds = () =>
    page.evaluate(async (id) => {
      const out: Record<string, string | null> = {};
      for (const name of ['candidate-photos', 'exercise-photos']) {
        const cache = await caches.open(name);
        for (const r of await cache.keys()) if (new RegExp(`/exc/${id}/|/ex/Pushups/`).test(r.url)) out[new URL(r.url).pathname.split('/').slice(-3).join('/')] = (await cache.match(r))!.headers.get('content-type');
      }
      return out;
    }, move.id);
  const right = { [`exc/${move.id}/0.webp`]: 'image/webp', [`exc/${move.id}/1.webp`]: 'image/webp', 'ex/Pushups/0.webp': 'image/webp', 'ex/Pushups/1.webp': 'image/webp' };
  await expect.poll(kinds, { timeout: 60_000 }).toEqual(right);
  await page.evaluate(async (id) => {
    for (const name of ['candidate-photos', 'exercise-photos']) {
      const cache = await caches.open(name);
      for (const r of await cache.keys()) if (new RegExp(`/exc/${id}/0|/ex/Pushups/0`).test(r.url)) await cache.put(r, new Response('<html>Sign in</html>', { headers: { 'content-type': 'text/html' } }));
    }
  }, move.id);
  expect(Object.values(await kinds()).filter((k) => k === 'text/html')).toHaveLength(2);
  await page.reload();
  await expect.poll(kinds, { timeout: 60_000 }).toEqual(right);
});

test('the signal comes and goes while the demos are saved: no error, and the rest is saved after', async ({ page, context }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await offlineReady(page);
  for (const n of [3, 12, 21, 30, 39]) {
    await expect.poll(async () => (await keptPhotos(page)).length, { timeout: 60_000, intervals: [20] }).toBeGreaterThanOrEqual(n);
    await context.setOffline(true);
    await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
    await context.setOffline(false);
  }
  await demosKept(page, ['Barbell_Squat']);
  expect(errors.filter((e) => !/Failed to load resource/.test(e))).toEqual([]);
});

test('offline with a demo that is not on the phone: the plain line, no picture', async ({ page, context }) => {
  const errors = watchErrors(page);
  await onMobileData(page); // nothing but the plan's photos is saved ahead
  await page.goto('./');
  await offlineReady(page);
  await context.setOffline(true);
  try {
    await quickWith(page, [['back squat', 'Barbell Back Squat']]);
    const info = await openInfo(page, 'Barbell Back Squat');
    await expect(info.getByTestId('demo-soon')).toHaveText('Photos show when you are back online');
    await expect(info.locator('img[alt$="position"]')).toHaveCount(0);
    // Still offline: back online the open info asks for its own photos.
    expect(await keptPhotos(page)).toEqual([]);
  } finally {
    await context.setOffline(false);
  }
  expect(errors).toEqual([]);
});

test('pictures cleared to make room: the demo seen a moment ago says so, never a broken picture', async ({ page, context }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __full?: boolean };
    const tx = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, s: string | string[], m?: IDBTransactionMode, o?: IDBTransactionOptions) {
      if (w.__full && m === 'readwrite' && [s].flat().includes('sets')) {
        w.__full = false;
        throw new DOMException('disk full', 'QuotaExceededError');
      }
      return tx.call(this, s, m, o);
    } as typeof IDBDatabase.prototype.transaction;
  });
  await page.goto('./');
  await offlineReady(page);
  await demosKept(page, ['Barbell_Squat']);
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 10, load: bar185 }] });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await context.setOffline(true);
  try {
    let info = await openInfo(page, 'Barbell Back Squat');
    await expect(info.getByTestId('info-frames').locator('img')).toHaveCount(2);
    await info.getByRole('button', { name: 'Back to workout' }).tap();
    await expect(info).toHaveCount(0);
    // The phone is full for this set: the app clears its pictures and saves the set.
    await page.evaluate(() => void ((window as unknown as { __full: boolean }).__full = true));
    await checkCurrent(view).tap();
    await expect(loggedRows(view)).toHaveCount(1);
    await expect.poll(() => keptPhotos(page)).toEqual([]);
    info = await openInfo(page, 'Barbell Back Squat');
    await expect(info.getByTestId('demo-soon')).toHaveText('Photos show when you are back online');
    await expect(info.locator('img[alt$="position"]')).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});
