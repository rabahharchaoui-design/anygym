// PLAN M18b: the celebration finish screen (docs/finish-celebration.md). Seeded workouts, then the
// finish screen as a person sees it at 393 x 852 and 440 x 956 (the doc's live phone check), with fit
// checks on the iPhone SE and the 320 floor (largest text too): the first workout and its badges, a
// PR with a better total than last time (the percent line) in a new city (the stamp), a plain
// workout with nothing earned (a quiet screen, no empty sections), tap to skip landing on the exact
// end state, reduced motion, Done then Undo, and Share's image (stats, badges and the date only).
// Shots of the end state and three mid sequence frames go to reports/monolith/m18b/.
import { expect, test, type Page } from './fixtures';
import { shot } from './helpers/auditShot';
import { idleFrames } from './helpers/frames';

const SHOTS = 'reports/monolith/m18b';
/** The shot's phone in its file name: the viewport for the two doc sizes, else the project. */
const shotDevice = (page: Page) => {
  const v = page.viewportSize()!;
  return { 393: '393x852', 440: '440x956', 375: 'iPhone-SE', 320: '320-floor' }[v.width] ?? `${v.width}x${v.height}`;
};
process.env.AUDIT_STATUS ??= '/tmp/m18b-shots.md';

const MIN = 60_000;
const DAY = 86_400_000;
const SQUAT = 'barbell-back-squat';
const BENCH = 'barbell-bench-press';
const bar = (total: number) => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [] });

const SIZES = { phone: { width: 393, height: 852 }, max: { width: 440, height: 956 } } as const;

type Rec = Record<string, unknown[]>;
const idb = (page: Page, records: Rec) =>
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

const activeGym = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown> | null>((resolve) => {
        const req = indexedDB.open('anygym');
        req.onsuccess = () => {
          const q = req.result.transaction('gyms', 'readonly').objectStore('gyms').getAll();
          q.onsuccess = () => {
            req.result.close();
            resolve((q.result as Array<Record<string, unknown>>).find((g) => g.isActive) ?? null);
          };
          q.onerror = () => resolve(null);
        };
        req.onerror = () => resolve(null);
      }),
  );

/** Noon of `daysAgo` days back, phone time: never an early bird, a night owl or a comeback by accident. */
const noon = (daysAgo: number) => {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
};

type Kind = 'first' | 'pr' | 'plain' | 'frames';

/**
 * Seeds one scenario and returns the workout to open:
 *   first: the only workout (first-workout and lifted 1k badges).
 *   pr: squat 135 x 5 x 3 last time, now 155 x 5 x 3 at a gym in Osaka: a PR, +14%, a new city.
 *   plain: the same workout as last time (no PR, no percent), every badge it could earn already owned.
 *   frames: pr with new-pr and new-city owned (no badge waits for a picture while frames are taken).
 */
async function seed(page: Page, kind: Kind): Promise<string> {
  await page.goto('./');
  await expect.poll(() => activeGym(page)).not.toBeNull();
  const gym = (await activeGym(page))!;
  const sessions: unknown[] = [];
  const sets: unknown[] = [];
  const add = (id: string, start: number, weight: number, gymId = gym.id as string, exercises = [SQUAT]) => {
    sessions.push({ id, gymId, startedAt: start, endedAt: start + 48 * MIN, imported: false, exerciseIds: exercises });
    exercises.forEach((ex, e) => {
      for (let i = 0; i < 3; i++) sets.push({ id: `${id}-${e}-${i}`, sessionId: id, exerciseId: ex, order: e * 3 + i, kind: 'work', uncertain: false, reps: 5, load: bar(weight) });
    });
  };
  const recs: Rec = { sessions, sets };
  if (kind === 'first') add('m18b-first', noon(1), 135);
  if (kind === 'pr' || kind === 'frames') {
    recs.gyms = [{ ...gym, id: 'm18b-osaka', name: 'Hotel Gym Umeda', city: 'Osaka', isActive: false }];
    add('m18b-before', noon(3), 135);
    add('m18b-pr', noon(1), 155, 'm18b-osaka');
    if (kind === 'frames') recs.badges = ['first-workout', 'lifted-t1', 'new-pr', 'new-city'].map((id) => ({ id, earnedAt: noon(3), sessionId: 'm18b-before' }));
  }
  if (kind === 'plain') {
    add('m18b-before', noon(3), 135, gym.id as string, [SQUAT, BENCH]);
    add('m18b-plain', noon(1), 135, gym.id as string, [SQUAT, BENCH]);
    recs.badges = ['first-workout', 'lifted-t1'].map((id) => ({ id, earnedAt: noon(3), sessionId: 'm18b-before' }));
  }
  await idb(page, recs);
  return { first: 'm18b-first', pr: 'm18b-pr', plain: 'm18b-plain', frames: 'm18b-pr' }[kind];
}

const main = (page: Page) => page.getByTestId('finish-screen');
const phase = (page: Page) => main(page).getAttribute('data-phase');
const settle = async (page: Page) => {
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('end');
  await expect.poll(() => main(page).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
};

/** What the end state is, piece by piece: every sequence piece's box, opacity and transform. */
const endState = (page: Page) =>
  main(page).evaluate((root) =>
    Array.from(root.querySelectorAll<HTMLElement>('[data-seq]')).map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { seq: el.dataset.seq, x: Math.round(r.x), y: Math.round(r.y + root.scrollTop), w: Math.round(r.width), h: Math.round(r.height), opacity: cs.opacity, transform: cs.transform };
    }),
  );

/** Nothing cut: every text piece inside the screen's width, nothing wider than its box, the Done bar clear. */
async function fits(page: Page, what: string) {
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    const root = document.querySelector('[data-testid="finish-screen"]')!;
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('h1, h2, p, li, [data-testid], [data-seq]'))) {
      const r = el.getBoundingClientRect();
      // The ring's half arcs turn inside the half that clips them: their own box is not what shows.
      if (r.width === 0 || el.closest('[data-side]')) continue;
      if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${el.dataset.testid ?? el.dataset.seq ?? el.tagName} off screen (${r.left.toFixed(0)}..${r.right.toFixed(0)})`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible') out.push(`${el.dataset.testid ?? el.tagName} cut`);
    }
    const bar = document.querySelector('[data-testid="finish-bar"]')!.getBoundingClientRect();
    if (bar.bottom > innerHeight + 0.5) out.push('Done bar below the screen');
    const main = root.getBoundingClientRect();
    if (main.bottom > bar.top + 0.5) out.push('the summary runs under the Done bar');
    return out;
  });
  expect(problems, what).toEqual([]);
  const done = page.getByRole('button', { name: 'Done', exact: true });
  await expect(done).toBeInViewport();
  const box = (await done.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  const share = (await page.getByTestId('finish-share').boundingBox())!;
  expect(share.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(share.width).toBeGreaterThanOrEqual(44);
  // One row (orchestrator, M18b judgement): Done and Share side by side, Share at the right on Done's
  // baseline, the bar about 80 pt plus the safe area (a quick workout has no Next up line above them).
  const bar = (await page.getByTestId('finish-bar').boundingBox())!;
  const vp = page.viewportSize()!;
  console.log(`BAR ${test.info().project.name} ${vp.width}x${vp.height} ${what}: ${bar.height.toFixed(1)} pt`);
  const stacked = share.y + share.height <= box.y + 1;
  const largeAtFloor = what.includes('largest') && vp.width <= 320;
  if (!(stacked && largeAtFloor)) {
    expect(stacked, 'Share on Done\'s row').toBe(false);
    expect(Math.abs(share.y + share.height - (box.y + box.height)), 'Share ends on Done\'s line').toBeLessThanOrEqual(8);
    expect(share.x, 'Share right of Done\'s words').toBeGreaterThan(box.x + 80);
    expect(bar.height, 'the bar about 80 pt').toBeLessThanOrEqual(what.includes('largest') ? 100 : 88);
  }
  // The two words on one baseline (the bottoms of their glyph boxes within a few points).
  // Inter's descender is 0.242 em: the baseline is the text box's bottom less that.
  const bottomOf = (name: string) => page.getByRole('button', { name, exact: true }).evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().bottom - 0.242 * parseFloat(getComputedStyle(el).fontSize); });
  if (!stacked) expect(Math.abs((await bottomOf('Done')) - (await bottomOf('Share'))), 'Share on Done\'s baseline').toBeLessThanOrEqual(3);
  // Nothing of the summary under the bar, and the two targets do not overlap.
  const doneWords = await page.getByRole('button', { name: 'Done', exact: true }).evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().right; });
  expect(doneWords, 'Done\'s words clear of Share').toBeLessThanOrEqual(share.x);
}

/** The Total lifted face, every glyph inside the screen (the M18a leftover: "58,320 l" at 320 with largest text). */
const totalWhole = (page: Page) =>
  page.getByTestId('finish-total').evaluate((el) => Array.from(el.querySelectorAll('[aria-hidden="true"] > *'))
      .filter((c) => c.getAttribute('data-c') !== ' ')
      .every((c) => c.getBoundingClientRect().right <= innerWidth + 0.5 && c.getBoundingClientRect().width > 0));

async function largestText(page: Page) {
  await page.evaluate(() => {
    const sizes = Array.from(document.querySelectorAll<HTMLElement>('body *')).map((el) => ({ el, size: parseFloat(getComputedStyle(el).fontSize), line: parseFloat(getComputedStyle(el).lineHeight) }));
    for (const { el, size, line } of sizes) {
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  });
}

/** The end state is not the only look: three paused moments of the sequence (confetti and hero, the numbers rolling, the ring and PRs). */
async function framesMidSequence(page: Page) {
  const id = await seed(page, 'frames');
  await page.goto(`./#/workout/${id}/done`);
  await expect.poll(() => phase(page)).toBe('play');
  await expect(page.getByTestId('finish-confetti')).toHaveCount(1);
  for (const t of [250, 800, 1500]) {
    await page.evaluate((ms) => {
      for (const a of document.getAnimations()) {
        a.pause();
        a.currentTime = ms;
      }
    }, t);
    await shot(page, 'm18b', `pr-frame-${t}ms`, `mid sequence, ${t} ms`, false, SHOTS, 700, shotDevice(page));
  }
}

// Each check runs on the phones it is about (the doc's two sizes on the iPhone 15 project, fit on the small ones); the others skip it.
const onlyIn = (...projects: string[]) => test.skip(!projects.includes(test.info().project.name), `runs in ${projects.join(', ')}`);

for (const [size, viewport] of Object.entries(SIZES)) {
  test.describe(`finish celebration at ${viewport.width} x ${viewport.height}`, () => {
    test.use({ viewport });
    test.beforeEach(() => onlyIn('iPhone 15'));

    test(`the first workout: Nice work., the stats, 1 of 3 this week, the first-workout and lifted badges (${size})`, async ({ page }) => {
      const id = await seed(page, 'first');
      await page.goto(`./#/workout/${id}/done`);
      await expect(page.getByTestId('finish-hero')).toHaveText('Nice work.');
      await expect(page.getByTestId('finish-title')).toHaveText('Workout saved');
      await settle(page);
      await expect(page.getByTestId('finish-total')).toHaveText('2,025 lb');
      await expect(page.getByTestId('finish-sets')).toHaveText('3');
      await expect(page.getByTestId('finish-duration')).toHaveText('48 min');
      await expect(page.getByTestId('finish-vs-last')).toHaveCount(0); // no last time
      await expect(page.getByTestId('finish-week-count')).toHaveText('1 of 3');
      await expect(page.getByTestId('finish-pr')).toHaveCount(0);
      await expect(page.getByTestId('finish-streak')).toHaveCount(0);
      await expect(page.getByTestId('finish-badge')).toHaveCount(2);
      await expect(page.getByTestId('finish-badge').first()).toHaveAttribute('data-badge-id', 'first-workout');
      await expect(page.getByTestId('finish-badge').nth(1)).toContainText('Lifted');
      await expect(page.getByTestId('finish-badge').nth(1)).toContainText('1k lb');
      // The final art, decoded (never a broken image).
      await expect.poll(() => page.locator('[data-badge="first-workout"] img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      await expect(page.getByTestId('finish-stamp')).toHaveCount(0);
      await expect(page.getByTestId('finish-exercise')).toHaveCount(1);
      await fits(page, `first ${size}`);
      await shot(page, 'm18b', 'first-end', 'the first workout, end state', false, SHOTS, 700, shotDevice(page));
      await main(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await shot(page, 'm18b', 'first-end-scrolled', 'the first workout, scrolled to the exercises', false, SHOTS, 700, shotDevice(page));
    });

    test(`a PR, +14% vs last time and a new city stamp (${size})`, async ({ page }) => {
      const id = await seed(page, 'pr');
      await page.goto(`./#/workout/${id}/done`);
      await settle(page);
      await expect(page.getByTestId('finish-total')).toHaveText('2,325 lb');
      await expect(page.getByTestId('finish-vs-last')).toHaveText('+14% vs last time'); // 2,325 over 2,025
      await expect(page.getByTestId('finish-pr')).toHaveCount(1);
      await expect(page.getByTestId('finish-pr')).toContainText('Barbell Back Squat');
      await expect(page.getByTestId('finish-pr')).toContainText('155 lb');
      await expect(page.getByTestId('finish-pr-plus')).toHaveText('+20 lb');
      await expect(page.getByTestId('finish-week-count')).toHaveText(/^\d of 3$/);
      await expect(page.getByTestId('finish-stamp-city')).toHaveText('OSAKA');
      await expect(page.getByTestId('finish-badge')).toHaveCount(3);
      await expect(page.locator('[data-testid="finish-badge"][data-badge-id="new-pr"]')).toHaveCount(1);
      await expect(page.locator('[data-testid="finish-badge"][data-badge-id="new-city"]')).toHaveCount(1);
      await fits(page, `pr ${size}`);
      await shot(page, 'm18b', 'pr-end', 'a PR, the percent line, end state', false, SHOTS, 700, shotDevice(page));
      await page.getByTestId('finish-stamp').scrollIntoViewIfNeeded();
      await shot(page, 'm18b', 'pr-end-badges-stamp', 'a PR, scrolled to the badges and the stamp', false, SHOTS, 700, shotDevice(page));
    });

    test(`a plain workout: a quiet screen, nothing earned, no empty sections (${size})`, async ({ page }) => {
      const id = await seed(page, 'plain');
      await page.goto(`./#/workout/${id}/done`);
      await settle(page);
      await expect(page.getByTestId('finish-hero')).toHaveText('Nice work.');
      await expect(page.getByTestId('finish-week')).toBeVisible();
      for (const none of ['finish-vs-last', 'finish-pr', 'finish-streak', 'finish-badge', 'finish-stamp', 'finish-badges-more']) await expect(page.getByTestId(none)).toHaveCount(0);
      // No section heading without rows under it.
      await expect(main(page).getByRole('heading', { name: /New PR|New badge/ })).toHaveCount(0);
      await expect(page.getByTestId('finish-exercise')).toHaveCount(2);
      // Collapsible: closed and open again.
      // FIT1 (G, Dec 17): the list starts closed (rows hidden), a tap opens both, a second tap hides them.
      await expect(page.getByTestId('finish-exercises-toggle')).toHaveAttribute('aria-expanded', 'false');
      await expect(page.getByTestId('finish-exercise').first()).toBeHidden();
      await page.getByTestId('finish-exercises-toggle').tap();
      await expect(page.getByTestId('finish-exercises-toggle')).toHaveAttribute('aria-expanded', 'true');
      await expect(page.getByTestId('finish-exercise').nth(0)).toBeVisible();
      await expect(page.getByTestId('finish-exercise').nth(1)).toBeVisible();
      await page.getByTestId('finish-exercises-toggle').tap();
      await expect(page.getByTestId('finish-exercise').first()).toBeHidden();
      await page.getByTestId('finish-exercises-toggle').tap();
      await expect(page.getByTestId('finish-exercise').nth(1)).toBeVisible();
      await fits(page, `plain ${size}`);
      await shot(page, 'm18b', 'quiet-end', 'a plain workout, end state', false, SHOTS, 700, shotDevice(page));
    });

    test(`three frames mid sequence (${size})`, async ({ page }) => framesMidSequence(page));
  });
}

test.describe('finish celebration behaviour', () => {
  test.use({ viewport: SIZES.phone });
  test.beforeEach(() => onlyIn('iPhone 15'));

  test('a tap anywhere skips to the exact end state (the same as a second visit)', async ({ page }) => {
    const id = await seed(page, 'pr');
    await page.goto(`./#/workout/${id}/done`);
    await expect.poll(() => phase(page)).toBe('play');
    await page.waitForTimeout(300);
    await page.getByTestId('finish-hero').tap();
    await expect.poll(() => phase(page)).toBe('end');
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0);
    await settle(page);
    const skipped = await endState(page);
    expect(skipped.every((p) => p.opacity === '1' || p.seq === 'pulse')).toBe(true);
    // A second visit shows the end state at once (played once per workout, ever).
    await page.goto('./#/history');
    await page.goto(`./#/workout/${id}/done`);
    await expect.poll(() => phase(page)).toBe('end');
    await settle(page);
    expect(await endState(page)).toEqual(skipped);
    await expect(page.getByTestId('finish-total')).toHaveText('2,325 lb');
  });

  test('reduced motion: no confetti or springs, the end state at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const id = await seed(page, 'first');
    await page.goto(`./#/workout/${id}/done`);
    await expect.poll(() => phase(page)).toBe('end');
    await expect(page.getByTestId('finish-confetti')).toHaveCount(0);
    // Only the one fade of the whole screen; nothing moves.
    const moving = await main(page).evaluate((root) => root.getAnimations({ subtree: true }).filter((a) => JSON.stringify((a.effect as KeyframeEffect).getKeyframes()).includes('transform')).length);
    expect(moving).toBe(0);
    await expect(page.getByTestId('finish-sets')).toHaveText('3');
    await expect(page.getByTestId('finish-badge')).toHaveCount(2);
  });

  test('Done goes to Today with "Workout saved", and Undo reopens the workout', async ({ page }) => {
    const id = await seed(page, 'first');
    await page.goto(`./#/workout/${id}/done`);
    // Done mid sequence: never breaks, never saves twice.
    await expect.poll(() => phase(page)).toBe('play');
    await page.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(page).toHaveURL(/#\/$/);
    const toast = page.getByRole('status').filter({ hasText: 'Workout saved · 3 sets' });
    await expect(toast).toBeVisible();
    await toast.getByRole('button', { name: 'Undo', exact: true }).tap();
    await expect(page).toHaveURL(new RegExp(`#/workout/${id}$`));
  });

  test('Share: a picture with the stats, the badges and the date only (no name, gym or city)', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __drawn: string[]; __shared: { name: string; type: string; size: number }[] };
      w.__drawn = [];
      w.__shared = [];
      const fill = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text: string, ...rest: [number, number, number?]) {
        w.__drawn.push(String(text));
        return fill.call(this, text, ...rest);
      };
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: { files: File[] }) => {
          for (const f of data.files) w.__shared.push({ name: f.name, type: f.type, size: f.size });
        },
      });
    });
    const id = await seed(page, 'pr');
    await page.goto(`./#/workout/${id}/done`);
    await page.getByTestId('finish-hero').tap();
    await settle(page);
    await page.getByTestId('finish-share').tap();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1);
    const shared = await page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number }[] }).__shared[0]!);
    expect(shared.type).toBe('image/png');
    expect(shared.size).toBeGreaterThan(1000);
    const drawn = await page.evaluate(() => (window as unknown as { __drawn: string[] }).__drawn);
    const all = drawn.join(' | ');
    for (const want of ['Nice work.', '2,325', 'lb', 'TOTAL LIFTED', '3', '48', 'min', 'New PR', 'New city', 'AnyGym']) expect(drawn, `drew ${want}`).toContain(want);
    const date = new Date(Date.now() - DAY);
    date.setHours(12, 48, 0, 0);
    expect(drawn).toContain(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase());
    // No personal info: not the workout's name, the gym, the city, or a place.
    for (const never of ['Quick workout', 'Hotel Gym Umeda', 'Osaka', 'OSAKA', 'Barbell Back Squat']) expect(all, `never ${never}`).not.toContain(never);
  });
});

test.describe('finish celebration fit on small phones @matrix', () => {
  test.beforeEach(() => onlyIn('iPhone SE', '320 floor'));
  test('three frames mid sequence', async ({ page }) => framesMidSequence(page));
  for (const kind of ['first', 'pr', 'plain'] as const) {
    test(`${kind}: nothing cut, nothing under the Done bar, largest text too`, async ({ page }) => {
      const id = await seed(page, kind);
      await page.goto(`./#/workout/${id}/done`);
      await page.getByTestId('finish-hero').tap();
      await settle(page);
      await fits(page, `${kind} normal text`);
      await shot(page, 'm18b', `${kind === 'plain' ? 'quiet' : kind}-end`, `${kind}, end state`, false, SHOTS, 700, shotDevice(page));
      await largestText(page);
      await fits(page, `${kind} largest text`);
      if (kind !== 'plain') expect(await totalWhole(page), `Total lifted whole with its unit: ${await page.getByTestId('finish-total').evaluate((el) => JSON.stringify(Array.from(el.querySelectorAll('[aria-hidden="true"] > *')).map((c) => [c.getAttribute('data-c'), Math.round(c.getBoundingClientRect().left), Math.round(c.getBoundingClientRect().right)])) + ' w' + innerWidth)}`).toBe(true);
      if (kind === 'pr') await shot(page, 'm18b', 'pr-largest-text', 'pr, largest text', false, SHOTS, 700, shotDevice(page));
    });
  }
});

// 60 fps (docs/finish-celebration.md, Performance): a requestAnimationFrame recorder over the whole
// sequence, confetti and count up included. Chromium runs it under 4x CPU slowdown (CDP); WebKit has
// no CPU throttle, so it runs at full speed there. The numbers are logged for the report (FPS lines);
// the real iPhone check is still Rabah's on device.
test.describe('finish celebration frame times @matrix', () => {
  test.use({ viewport: SIZES.phone });
  test.beforeEach(() => onlyIn('iPhone 15', 'Pixel 7'));
  for (const kind of ['pr', 'first'] as const) {
    test(`frame times through the sequence (${kind})`, async ({ page, browserName }) => {
      const id = await seed(page, kind);
      if (browserName === 'chromium') {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      }
      // The host's own floor: an idle page under the same throttle (headless Chromium draws 15 to 30 fps idle here).
      const idle = await idleFrames(page);
      await page.goto(`./#/workout/${id}/done`);
      await expect.poll(() => phase(page), { timeout: 15_000 }).toBe('play');
      // From the first moment the sequence plays to its end state.
      await page.evaluate(() => {
        const w = window as unknown as { __frames: number[] };
        w.__frames = [];
        let last = 0;
        const loop = (t: number) => {
          if (last) w.__frames.push(t - last);
          last = t;
          if (document.querySelector('[data-phase="play"]')) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      });
      await expect.poll(() => phase(page), { timeout: 20_000 }).toBe('end');
      const frames = await page.evaluate(() => (window as unknown as { __frames: number[] }).__frames.slice());
      const sorted = [...frames].sort((a, b) => a - b);
      const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
      const long = frames.filter((f) => f > 34).length;
      const line = `FPS ${test.info().project.name} ${browserName === 'chromium' ? '4x CPU slowdown' : 'no throttle (WebKit)'} ${kind}: ${frames.length} frames, p50 ${at(0.5).toFixed(1)} ms, p95 ${at(0.95).toFixed(1)} ms, max ${(sorted.at(-1) ?? 0).toFixed(1)} ms, ${long} over 34 ms | idle page p50 ${idle.p50.toFixed(1)} ms, p90 ${idle.p90.toFixed(1)} ms`;
      console.log(line);
      test.info().annotations.push({ type: 'fps', description: line });
      expect(frames.length).toBeGreaterThan(30);
    });
  }
});
