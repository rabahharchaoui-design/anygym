// PLAN M18d: the final Monolith badge art (public/badges, art-manifest sets.m18) on the Badges page,
// the tier ladder, the finish screen and the share image. Earned badges wear the 512 file, locked
// ones the -locked file (never a CSS grayscale), the tier text sits beside the art, the 6 run and gym
// badges (PLAN 5.3) show locked until earned. Offline before the art was kept, and after the free-room step emptied the
// picture caches: the flat titanium square with the name beside it, no broken picture, no console
// error; online again the art loads from the network. A workout that is open saves the art of the
// badges it could earn, so they show offline on its finish screen. Reduce Motion: the end state at
// once with the art. Normal and largest text, at the 320 floor, iPhone SE, 15 Pro and 17 Pro Max.
// Shots go to reports/monolith/m18d/.
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { checkLayout, fullyShown, simulateSafeAreas } from './helpers/layout';
import { largestTextExact } from './helpers/largeText';
import { offlineReady } from './helpers/offline';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
test.beforeEach(({ browserName }) => test.skip(browserName !== 'webkit', 'iPhone sizes only (WebKit)'));

const SHOTS = 'reports/monolith/m18d';
const SQUAT = 'barbell-back-squat';
// PLAN 5.3: the six run and gym badges are live; a workout never saves ahead a run badge's art.
const RUN_ONLY = ['5k', '10k', 'half-marathon'];
const LIVE_53 = ['5k', '10k', 'half-marathon', 'hotel-hero', 'iron-week', 'plate-master'];
const M18 = ['first-workout', 'streak-3', 'streak-7', 'streak-30', 'week-complete', 'new-pr', 'early-bird', 'night-owl', 'new-city', 'comeback'];
const DAY = 86_400_000;

const put = (page: Page, records: Record<string, unknown[]>) =>
  page.evaluate(
    (recs) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction(Object.keys(recs), 'readwrite');
          for (const n of Object.keys(recs)) for (const r of recs[n]!) tx.objectStore(n).put(r);
          tx.oncomplete = () => {
            req.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    records,
  );

const errors = (page: Page) => {
  const out: string[] = [];
  page.on('console', (m) => void (m.type() === 'error' && out.push(m.text())));
  page.on('pageerror', (e) => out.push(e.message));
  return out;
};

/** The id of the active gym the app made on its first open, or null before it exists. */
const activeGym = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<string | null>((done) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => done(null);
        req.onsuccess = () => {
          const q = req.result.transaction('gyms', 'readonly').objectStore('gyms').getAll();
          q.onsuccess = () => {
            req.result.close();
            done((q.result as { id: string; isActive: boolean }[]).find((g) => g.isActive)?.id ?? null);
          };
          q.onerror = () => done(null);
        };
      }),
  );

/**
 * The app's own idle preloads of other screens (the Run tab, Quick) have finished: with the service
 * worker blocked, going offline in the middle of one cuts it and WebKit logs that, which is not about
 * the art. Settled when no new file arrived for a second.
 */
async function quiet(page: Page) {
  let last = -1;
  await expect
    .poll(async () => {
      const n = await page.evaluate(() => performance.getEntriesByType('resource').length);
      const same = n === last;
      last = n;
      return same;
    }, { intervals: [1000], timeout: 30_000 })
    .toBe(true);
}

const noon = (daysAgo: number) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
};

/** The app opened once (its gym made), then one finished workout of 5 x 405 x 5 squats yesterday at noon: 10,125 lb. */
async function seedWorkout(page: Page, id = 'm18d-done') {
  await page.goto('./');
  await expect(page.getByTestId('tab-you')).toBeVisible();
  // The app's own gym (made on the first open), so the workout is a plain one at a known place.
  await expect.poll(() => activeGym(page)).not.toBeNull();
  const gymId = (await activeGym(page))!;
  const start = noon(1);
  await put(page, {
    sessions: [{ id, gymId, startedAt: start, endedAt: start + 45 * 60_000, imported: false, exerciseIds: [SQUAT] }],
    sets: Array.from({ length: 5 }, (_, i) => ({ id: `${id}-${i}`, sessionId: id, exerciseId: SQUAT, order: i, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 405, barWeight: 45, perSide: [45, 45, 45, 45] } })),
  });
  return id;
}

/** Four stored badges: one tier family at its second tier, the other at its first. */
const seedBadges = (page: Page) => put(page, { badges: ['first-workout', 'new-pr', 'workouts-t1', 'lifted-t1', 'lifted-t2'].map((id) => ({ id, earnedAt: noon(2), sessionId: 'old' })) });

async function openBadges(page: Page) {
  await page.getByTestId('tab-you').click();
  await page.getByTestId('settings-badges').click();
  await expect(page.getByTestId('badges-grid')).toBeVisible();
}

/** Every picture in `scope` has really arrived (decoded, not a broken image). */
const allDecoded = (page: Page, selector: string) =>
  expect.poll(() => page.locator(selector).evaluateAll((imgs) => imgs.length > 0 && (imgs as HTMLImageElement[]).every((i) => i.complete && i.naturalWidth === 512))).toBe(true);

test.describe('the Badges page @matrix', () => {
  for (const text of ['normal', 'largest'] as const) {
    test(`earned art, locked art, tier text beside, no future badge (${text} text)`, async ({ page }) => {
      const errs = errors(page);
      await simulateSafeAreas(page);
      await seedWorkout(page);
      await seedBadges(page);
      await openBadges(page);
      const earned = new Set(['first-workout', 'new-pr', 'workouts-t1', 'lifted-t2']);
      for (const id of [...M18, 'workouts-t1', 'lifted-t2']) {
        const img = page.getByTestId(`badge-${id}`).locator('img');
        await expect(img, id).toHaveAttribute('src', new RegExp(`/badges/badge-${id}${earned.has(id) ? '' : '-locked'}\\.png$`));
        await expect(img).toHaveAttribute('width', '64');
        await expect(img).toHaveAttribute('height', '64');
        await expect(img).toHaveAttribute('alt', '');
        // The -locked file is the locked look: never a CSS filter on the earned one.
        expect(await img.evaluate((el) => getComputedStyle(el).filter)).toBe('none');
      }
      await allDecoded(page, '[data-testid="badges-grid"] img');
      await expect(page.getByTestId('badge-workouts-t1').locator('.num')).toHaveText('10 workouts');
      await expect(page.getByTestId('badge-lifted-t2').locator('.num')).toHaveText('10k lb');
      // The tier text is beside the art, not on it.
      const art = (await page.getByTestId('badge-lifted-t2').locator('img').boundingBox())!;
      const tier = (await page.getByTestId('badge-lifted-t2').locator('.num').boundingBox())!;
      expect(tier.y).toBeGreaterThanOrEqual(art.y + art.height - 1);
      await expect(page.getByTestId('badge-early-bird')).toContainText('Start a workout before 7 AM');
      await expect(page.getByTestId('badge-night-owl')).toContainText('Start a workout after 9 PM');
      for (const slug of LIVE_53) await expect(page.getByTestId(`badge-${slug}`).locator('img')).toHaveAttribute('src', new RegExp(`badge-${slug}-locked\\.png$`));
      if (text === 'largest') {
        await largestTextExact(page);
        for (const id of ['lifted-t2', 'night-owl']) {
          const item = page.getByTestId(`badge-${id}`);
          await item.scrollIntoViewIfNeeded();
          for (const t of await item.locator('span').all()) if (await t.isVisible()) expect(await fullyShown(t), `${id} text shown`).toBe(true);
        }
        await page.getByTestId('badges-grid').evaluate((g) => g.scrollIntoView());
      }
      await checkLayout(page);
      await shotIn(page, SHOTS, `badges-page-${text}`);
      expect(errs).toEqual([]);
    });
  }

  test('the tier ladder shows each tier with its own art, earned or locked', async ({ page }) => {
    await seedWorkout(page);
    await seedBadges(page);
    await openBadges(page);
    await page.getByTestId('badge-lifted-t2').click();
    const sheet = page.getByRole('dialog', { name: 'Badge tiers' });
    for (const [id, locked] of [['lifted-t1', false], ['lifted-t2', false], ['lifted-t3', true]] as const) {
      await expect(sheet.getByTestId(`ladder-${id}`).locator('img')).toHaveAttribute('src', new RegExp(`badge-${id}${locked ? '-locked' : ''}\\.png$`));
    }
    await expect(sheet).toContainText('Lifted 100k lb · Locked');
    await allDecoded(page, '[role="dialog"] img');
    await shotIn(page, SHOTS, 'ladder');
  });
});

test.describe('the finish screen and its share image @matrix', () => {
  test('a newly earned badge shows its art at 96 pt with the tier text beside it (Reduce Motion: at once)', async ({ page }) => {
    const errs = errors(page);
    await simulateSafeAreas(page);
    const id = await seedWorkout(page);
    await page.goto(`./#/workout/${id}/done`);
    const screen = page.getByTestId('finish-screen');
    await expect(screen).toHaveAttribute('data-phase', 'end');
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0);
    const badges = page.getByTestId('finish-badge');
    await expect(badges).toHaveCount(3);
    await expect(badges.nth(0)).toHaveAttribute('data-badge-id', 'first-workout');
    // PLAN 5.3: 405 lb on the squat is two plates: Plate master, in catalog order before the tiers.
    await expect(badges.nth(1)).toHaveAttribute('data-badge-id', 'plate-master');
    await expect(badges.nth(2)).toHaveAttribute('data-badge-id', 'lifted-t2');
    await expect(badges.nth(2).locator('img')).toHaveAttribute('src', /badges\/badge-lifted-t2\.png$/);
    // FIT1 (G, Dec 17): the workout finish screen's compact badges are 64 pt (the run summary keeps 96, badges-5.3).
    await expect(badges.nth(2).locator('img')).toHaveAttribute('width', '64');
    await expect(badges.nth(2)).toHaveAttribute('aria-label', 'Lifted 10k lb');
    await expect(badges.nth(2).locator('.num')).toHaveText('10k lb');
    await allDecoded(page, '[data-testid="finish-badge"] img');
    const art = (await badges.nth(2).locator('img').boundingBox())!;
    const tier = (await badges.nth(2).locator('.num').boundingBox())!;
    expect(tier.x >= art.x + art.width - 1 || tier.y >= art.y + art.height - 1, 'tier text beside the art').toBe(true);
    await badges.nth(0).scrollIntoViewIfNeeded();
    await checkLayout(page);
    await shotIn(page, SHOTS, 'finish-new-badge');
    await largestTextExact(page);
    await badges.nth(2).scrollIntoViewIfNeeded();
    expect(await fullyShown(badges.nth(2).locator('.num'))).toBe(true);
    if (test.info().project.name === 'iPhone 15') await shotIn(page, SHOTS, 'finish-new-badge-largest');
    expect(errs).toEqual([]);
  });

  test('the share image carries the badge art (and the flat square when the art was never kept)', async ({ page, context }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shared: File[] };
      w.__shared = [];
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d: { files: File[] }) => void w.__shared.push(...d.files) });
    });
    const id = await seedWorkout(page);
    /** The share card's first badge slot (x 72, y 1020, 170 square): how many colours it holds, and the card as a data URL for the shot. */
    const slot = () =>
      page.evaluate(async () => {
        const w = window as unknown as { __shared: File[] };
        const file = w.__shared[w.__shared.length - 1]!;
        const bmp = await createImageBitmap(file);
        const c = document.createElement('canvas');
        c.width = bmp.width;
        c.height = bmp.height;
        const ctx = c.getContext('2d')!;
        ctx.drawImage(bmp, 0, 0);
        const px = ctx.getImageData(72, 1020, 170, 170).data;
        const colours = new Set<number>();
        for (let i = 0; i < px.length; i += 4) colours.add((px[i]! << 16) | (px[i + 1]! << 8) | px[i + 2]!);
        return { colours: colours.size, size: [bmp.width, bmp.height], url: c.toDataURL('image/jpeg', 0.7) };
      });
    const showCard = async (url: string, name: string) => {
      // The shot is the shared PNG alone: a page exactly the card's shape, the picture filling it (no band).
      const card = await page.context().newPage();
      const width = page.viewportSize()!.width;
      await card.setViewportSize({ width, height: Math.round((width * 1350) / 1080) });
      await card.setContent(`<body style="margin:0"><img src="${url}" style="width:100%;display:block"></body>`);
      const shown = await card.locator('img').evaluate((i: HTMLImageElement) => ({ natural: [i.naturalWidth, i.naturalHeight], box: [i.clientWidth, i.clientHeight], view: [innerWidth, innerHeight] }));
      expect(shown.natural, 'the real file is the card, 1080 x 1350').toEqual([1080, 1350]);
      expect(Math.abs(shown.box[1]! - shown.view[1]!), 'the picture fills the shot, no band').toBeLessThanOrEqual(1);
      await shotIn(card, SHOTS, name);
      await card.close();
    };
    await page.goto(`./#/workout/${id}/done`);
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    await allDecoded(page, '[data-testid="finish-badge"] img');
    await page.getByTestId('finish-share').tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: File[] }).__shared.length)).toBe(1);
    const withArt = await slot();
    expect(withArt.size).toEqual([1080, 1350]);
    expect(withArt.colours, 'the art: many shades in the badge slot').toBeGreaterThan(50);
    await showCard(withArt.url, 'share-image');

    // Offline, never kept: the same card with the flat titanium square in the slot.
    await page.goto('./#/');
    await quiet(page);
    await context.setOffline(true);
    await page.goto(`./#/workout/${id}/done`);
    await expect(page.getByTestId('finish-badge').first().locator('[data-state="words"]')).toBeVisible();
    await page.getByTestId('finish-share').tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: File[] }).__shared.length)).toBe(2);
    const square = await slot();
    expect(square.colours, 'a flat square: only the graphite and the titanium').toBeLessThanOrEqual(4);
    expect(square.colours).toBeGreaterThanOrEqual(2);
  });
});

test.describe('offline and the free-room step @matrix', () => {
  test('offline before the art was kept: the flat square and the name, no picture asked, no console error', async ({ page, context }) => {
    const errs = errors(page);
    await simulateSafeAreas(page);
    const id = await seedWorkout(page);
    await seedBadges(page);
    await page.goto(`./#/workout/${id}/done`);
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    // The Badges screen's own file loads online (it is not the art), then the phone goes offline.
    await page.goto('./#/');
    await openBadges(page);
    await page.goto('./#/');
    await quiet(page);
    await context.setOffline(true);
    await openBadges(page);
    await expect(page.locator('[data-testid="badges-grid"] img')).toHaveCount(0);
    const item = page.getByTestId('badge-lifted-t2');
    await expect(item.getByRole('img', { name: 'Lifted' })).toBeVisible();
    await expect(item).toContainText('10k lb');
    const box = (await item.locator('[data-state="words"]').boundingBox())!;
    expect([box.width, box.height]).toEqual([64, 64]);
    await checkLayout(page);
    // Earned keeps the titanium square; locked is the dim locked tone with the hairline (tokens), never the same.
    const look = (id: string) => page.getByTestId(`badge-${id}`).locator('[data-state="words"] [role="img"]').evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, edge: getComputedStyle(el).boxShadow }));
    const token = (name: string) => page.evaluate((n) => { const d = document.createElement('i'); d.style.color = `var(${n})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }, name);
    const earnedLook = await look('first-workout');
    const lockedLook = await look('streak-3');
    expect(earnedLook.bg).toBe(await token('--titanium'));
    expect(lockedLook.bg).toBe(await token('--surface-solid-2'));
    expect(lockedLook.bg).not.toBe(earnedLook.bg);
    expect(lockedLook.edge).toContain(await token('--hairline'));
    await shotIn(page, SHOTS, 'badges-offline');
    expect(errs).toEqual([]);
  });

  test('after the free-room step cleared the cache: words offline, the art again from the network online', async ({ page, context }) => {
    const errs = errors(page);
    await seedWorkout(page);
    await seedBadges(page);
    await openBadges(page);
    await allDecoded(page, '[data-testid="badges-grid"] img');
    // lib/photoWarm freePhotoCache: every picture cache goes.
    await page.evaluate(async () => {
      for (const name of ['exercise-photos', 'badge-art', 'candidate-photos']) await caches.delete(name);
    });
    await page.goto('./#/');
    await quiet(page);
    await context.setOffline(true);
    await openBadges(page);
    await expect(page.locator('[data-testid="badges-grid"] img')).toHaveCount(0);
    await expect(page.locator('[data-testid="badges-grid"] [data-state="words"]')).toHaveCount(18);
    await page.goto('./#/');
    await context.setOffline(false);
    await openBadges(page);
    await allDecoded(page, '[data-testid="badges-grid"] img');
    await expect(page.locator('[data-testid="badges-grid"] [data-state="words"]')).toHaveCount(0);
    expect(errs).toEqual([]);
  });
});

test.describe('art saved ahead during a workout', () => {
  test.use({ serviceWorkers: 'allow' });

  test('an open workout saves the art it could earn; offline its finish screen shows it', async ({ page, context }) => {
    test.skip(test.info().project.name !== 'iPhone 15', 'one phone: the service worker path');
    const errs = errors(page);
    await seedWorkout(page, 'm18d-earlier');
    await offlineReady(page);
    const live = 'm18d-live';
    await put(page, { badges: [{ id: 'new-pr', earnedAt: noon(2), sessionId: 'old' }], sessions: [{ id: live, gymId: 'gym', startedAt: Date.now() - 60_000, imported: false, exerciseIds: [SQUAT] }] });
    await page.goto(`./#/workout/${live}`);
    // Every badge not owned a workout could earn (18 of 19: the run badges are left out) lands in the badge-art cache; the owned one is not fetched again.
    const kept = () => page.evaluate(async () => (await (await caches.open('badge-art')).keys()).map((r) => r.url.split('/').pop()!));
    await expect.poll(async () => (await kept()).filter((f) => !f.includes('locked')).length, { timeout: 30_000 }).toBe(18);
    expect(await kept()).not.toContain('badge-new-pr.png');
    for (const f of RUN_ONLY) expect((await kept()).some((k) => k.includes(f))).toBe(false);
    await quiet(page);
    await context.setOffline(true);
    await page.goto('./#/workout/m18d-earlier/done');
    await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
    await expect(page.getByTestId('finish-badge')).toHaveCount(3);
    await allDecoded(page, '[data-testid="finish-badge"] img');
    await shotIn(page, SHOTS, 'finish-offline-saved-ahead');
    expect(errs).toEqual([]);
  });
});
