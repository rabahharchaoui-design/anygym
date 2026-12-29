// A hotel Wi-Fi's sign-in page kept as a demo photo (200, text/html) by a build from before
// src/lib/rightKind.ts. That cache outlives an app update. Offline, with the real service worker: that
// move shows its honest empty state and stays so, the other moves' demos stay put, and nothing is asked
// for again and again. Back online the photo is fetched again.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { offlineReady, onMobileData } from './helpers/offline';
import { exerciseView, quickWith } from './workout-helpers';

test.use({ serviceWorkers: 'allow' });
test.skip(() => !['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'two WebKit phones: the service worker, not layout');

const SQUAT = 'barbell-back-squat';
const PICKS: Array<[string, string]> = [['back squat', 'Barbell Back Squat'], ['leg press', 'Leg Press'], ['bench press', 'Barbell Incline Bench Press']];
const WATCH_MS = 3_000;

type Seen = { drawn: Record<string, number>; failed: Record<string, number> };

/** From the first line of the page on: how often each demo photo was put on the page, and failed to load. */
const watchPhotos = (page: Page) =>
  page.addInitScript(() => {
    const seen: Seen = { drawn: {}, failed: {} };
    (window as unknown as { __photos: Seen }).__photos = seen;
    const note = (to: Record<string, number>, img: HTMLImageElement) => {
      const name = /\/ex\/([^?]+)/.exec(img.src)?.[1];
      if (name) to[name] = (to[name] ?? 0) + 1;
    };
    document.addEventListener('error', (e) => e.target instanceof HTMLImageElement && note(seen.failed, e.target), true);
    new MutationObserver((all) => {
      for (const m of all) for (const n of m.addedNodes) if (n instanceof Element) for (const i of [n, ...n.querySelectorAll('img')]) if (i instanceof HTMLImageElement) note(seen.drawn, i);
    }).observe(document, { childList: true, subtree: true });
  });
const seen = (page: Page) => page.evaluate(() => (window as unknown as { __photos: Seen }).__photos);
/** What happened to the photos while the screen was left alone. */
const whileLeftAlone = async (page: Page) => {
  const before = await seen(page);
  await page.evaluate((ms) => new Promise((done) => setTimeout(done, ms)), WATCH_MS);
  return { before, after: await seen(page) };
};

/** Every kept squat photo named by `file`, by the kind it is kept as. */
const keptKinds = (page: Page, file: string) =>
  page.evaluate(async (f) => {
    const cache = await caches.open('exercise-photos');
    const mine = (await cache.keys()).filter((r) => r.url.includes(f));
    return Promise.all(mine.map(async (r) => (await cache.match(r))?.headers.get('content-type') ?? null));
  }, file);

/** The app's own squat photo, and whether these are the bytes kept for it now. */
const REAL_SQUAT = [...readFileSync('public/ex/Barbell_Squat/0.webp')];
const squatKept = (page: Page, bytes: number[]) =>
  page.evaluate(async (want) => {
    const cache = await caches.open('exercise-photos');
    const key = (await cache.keys()).find((r) => r.url.includes('/ex/Barbell_Squat/0.webp'));
    return !!key && [...new Uint8Array(await (await cache.match(key))!.arrayBuffer())].join() === want;
  }, bytes.join());
/** Keeps these bytes as the squat's first photo. The JPG twin goes: a kept twin would rightly be drawn instead. */
const putSquat = (page: Page, bytes: number[], type: string) =>
  page.evaluate(async ({ bytes: b, type: t }) => {
    const cache = await caches.open('exercise-photos');
    const mine = (await cache.keys()).map((r) => r.url).filter((u) => u.includes('/ex/Barbell_Squat/0.'));
    for (const u of mine) await cache.delete(u, { ignoreVary: true });
    await cache.put(mine.find((u) => u.includes('0.webp'))!, new Response(new Uint8Array(b), { headers: { 'Content-Type': t } }));
  }, { bytes, type });

/** A workout of three moves with every demo kept, the squat's first photo then replaced, no signal, the app opened again. */
async function offlineWithBadSquat(page: Page, body: string, type: string) {
  await onMobileData(page); // no background save: only what the screens showed is kept
  await watchPhotos(page);
  await quickWith(page, PICKS);
  await offlineReady(page);
  await expect(page.locator('[data-testid="thumb"][data-photo]')).toHaveCount(PICKS.length);
  for (const f of ['Barbell_Squat/0.webp', 'Barbell_Squat/1.webp', 'Leg_Press/0.webp', 'Barbell_Incline_Bench_Press_-_Medium_Grip/0.webp']) await expect.poll(() => keptKinds(page, `/ex/${f}`)).toEqual(['image/webp']);
  await putSquat(page, [...Buffer.from(body)], type);
  await page.context().setOffline(true);
  await page.reload();
}

const KEPT = [
  { what: 'a sign-in page', body: '<html>Sign in</html>', type: 'text/html', fails: 0 },
  // Named a picture but not one: only drawing it tells. It may fail once, never again in the visit.
  { what: 'a broken picture', body: 'not a picture', type: 'image/webp', fails: 1 },
];

for (const { what, body, type, fails } of KEPT) {
  test(`${what} kept as a demo photo: offline that move alone shows no photo, and nothing loads in a loop`, async ({ page, context }) => {
    await offlineWithBadSquat(page, body, type);
    try {
      const thumb = (id: string) => page.getByTestId(`row-${id}`).getByTestId('thumb');
      await expect(page.locator('[data-testid="thumb"][data-photo] img').first()).toBeVisible();
      const list = await whileLeftAlone(page);
      expect(list.after, 'the list stays as it is').toEqual(list.before);
      expect(list.after.failed['Barbell_Squat/0.webp'] ?? 0).toBe(fails);
      expect(Object.keys(list.after.failed).filter((f) => !f.startsWith('Barbell_Squat/0'))).toEqual([]);
      expect(list.after.drawn['Leg_Press/0.webp']).toBe(1);
      await expect(thumb(SQUAT)).not.toHaveAttribute('data-photo');
      await expect(page.locator('[data-testid="thumb"][data-photo]')).toHaveCount(PICKS.length - 1);

      await page.getByTestId(`row-${SQUAT}`).tap();
      await exerciseView(page, SQUAT).getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
      await expect(page.getByTestId('exercise-info').getByText('Photos show when you are back online')).toBeVisible();
      const info = await whileLeftAlone(page);
      expect(info.after, 'the exercise stays as it is').toEqual(info.before);
      expect(info.after.failed['Barbell_Squat/0.webp'] ?? 0).toBe(fails);
    } finally {
      await context.setOffline(false);
    }
    // A failed drawing never touches what is kept: not deleted, not written over.
    if (type !== 'text/html') return expect(await squatKept(page, [...Buffer.from(body)])).toBe(true);
    // Back online: what is kept is the real photo again, and the exercise opened again shows it.
    await expect.poll(() => squatKept(page, REAL_SQUAT)).toBe(true);
    await page.reload();
    if (!(await page.getByTestId('exercise-info').isVisible())) await exerciseView(page, SQUAT).getByRole('button', { name: 'How to do Barbell Back Squat' }).tap();
    const frames = page.getByTestId('exercise-info').locator('img[alt$="position"]');
    await expect(frames).toHaveCount(2);
    await expect.poll(() => frames.first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  });
}

test('a photo that failed once offline shows again after the signal was back while another screen was open', async ({ page, context }) => {
  await offlineWithBadSquat(page, 'not a picture', 'image/webp');
  const thumb = page.getByTestId(`row-${SQUAT}`).getByTestId('thumb');
  try {
    await expect.poll(async () => (await seen(page)).failed['Barbell_Squat/0.webp']).toBe(1);
    await expect(thumb).not.toHaveAttribute('data-photo');
    // The file was good after all: a failure of the moment.
    await putSquat(page, REAL_SQUAT, 'image/webp');
    const workout = new URL(page.url()).hash;
    await page.evaluate(() => void (location.hash = '#/history'));
    await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible();
    await expect(page.getByTestId('thumb')).toHaveCount(0);
    for (const off of [false, true]) {
      await context.setOffline(off);
      await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(!off);
    }
    await page.evaluate((h) => void (location.hash = h), workout);
    await expect(thumb).toHaveAttribute('data-photo', '');
    await expect.poll(() => thumb.locator('img').first().evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  } finally {
    await context.setOffline(false);
  }
});
