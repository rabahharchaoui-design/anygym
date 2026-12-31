// A plan's name as a heading, by its length, on the plan page and on the plan reveal: 28 characters or fewer exactly
// as they always were, longer ones at most two lines at any width and text size, never under 18 px and never cut at
// the side (src/ui/useTitleFit.ts). A name too long even at 18 px ends its second line in an ellipsis.
import { expect, test, type Locator, type Page } from './fixtures';
import { drafted } from './helpers/intakeFunnel';
import { largestTextExact } from './helpers/largeText';
import { dbAll, dbPut, navIdle } from './workout-helpers';

const NAMES: Record<string, string> = {
  10: 'Push Day A',
  28: 'No Equipment 3 Day, easy now',
  29: 'No Equipment 3 Day, easy legs',
  30: 'No Equipment 3 Day, easy on me',
  31: 'No Equipment 3 Day, easy on hip',
  32: 'No Equipment 3 Day, easy on neck',
  45: 'No Equipment 3 Day, easy on knees and wrists2',
  48: 'No Equipment 3 Day, easy on shoulders and wrists',
  60: 'No Equipment 3 Day, easy on shoulders and wrists and ankles',
  80: 'No Equipment 3 Day, easy on shoulders and wrists and both ankles, made for home',
  word: 'Donaudampfschifffahrtskapitaen',
};
for (const n of [60, 80]) NAMES[n] = NAMES[n]!.padEnd(n, '2');
const LONG = Object.keys(NAMES).filter((k) => NAMES[k]!.length > 28);
const DIR = process.env.TITLE_SHOTS;
const day = { n: 1, name: 'Full body', blocks: [{ type: 'single', sets: 3, restSec: 60, exercise: 'Pushups', id: 'Pushups', reps: [8, 12] }] };

const measure = (title: Locator) =>
  title.evaluate((el) => {
    const s = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    // Chromium counts letters reaching past the tight line height in scrollHeight (6 px at 49 px), so the allowance
    // grows with the font. A hidden line adds at least 0.95em, so a real cut is still caught.
    return { size: parseFloat(s.fontSize), lines: el.clientHeight / parseFloat(s.lineHeight), over: el.scrollWidth - el.clientWidth, right: box.right - innerWidth, cut: el.scrollHeight > el.clientHeight + Math.max(4, parseFloat(s.fontSize) * 0.2) };
  });
type Got = Awaited<ReturnType<typeof measure>>;

function holds(got: Got, what: string) {
  expect(got.lines, `${what}: at most two lines`).toBeLessThanOrEqual(2.1);
  expect(got.over, `${what}: nothing cut at the side`).toBeLessThanOrEqual(0);
  expect(got.right, `${what}: inside the screen`).toBeLessThanOrEqual(0);
  expect(got.size, `${what}: never under 18 px`).toBeGreaterThanOrEqual(18);
}

const shot = async (page: Page, where: string, key: string) => {
  if (DIR && ['29', '45', '80', 'word'].includes(key)) await page.screenshot({ path: `${DIR}/${where}-${test.info().project.name.replace(/ /g, '-')}-${key}.png` });
};

async function planPage(page: Page, key: string) {
  await page.goto(`./#/plans/mine-size-${key}`);
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText(NAMES[key]!);
  await navIdle(page);
  return title;
}
async function seedPlans(page: Page) {
  await page.goto('./');
  const plans = Object.entries(NAMES).map(([key, name], i) => ({ id: `mine-size-${key}`, name, source: 'generated', createdAt: i, definition: { id: `mine-size-${key}`, name, summary: 'Test.', gymType: 'none', goal: 'muscle', level: 'beginner', daysPerWeek: 1, progressionMode: 'double', days: [day] } }));
  await dbPut(page, { plans });
  await page.reload();
}

test('the names are as long as they say', () => {
  for (const [key, name] of Object.entries(NAMES)) expect(name, key).toHaveLength(key === 'word' ? 30 : Number(key));
});

test('plan page: a name of any length takes two lines at most when long @matrix', async ({ page }) => {
  await seedPlans(page);
  const last = (await measure(await planPage(page, '28'))).size;
  for (const key of LONG) {
    const title = await planPage(page, key);
    const got = await measure(title);
    if (key === '29') {
      expect(got.size, '29 characters never bigger than 28').toBeLessThanOrEqual(last);
      expect(got.size / last, '28 to 29 characters is a small step').toBeGreaterThan(0.75);
    }
    holds(got, `plan page, ${key}`);
    // Cut only at the smallest size, and never the plan names the app itself makes (48 characters at most).
    if (got.cut) expect(got.size, `${key}: cut only at 18 px`).toBe(18);
    if (Number(key) <= 48) expect(got.cut, `${key}: whole`).toBe(false);
    await shot(page, 'plan', key);
  }
  const title = await planPage(page, '45');
  await largestTextExact(page);
  holds(await measure(title), 'plan page, 45 at 130%');
});

test.describe('a cold load', () => {
  test.use({ serviceWorkers: 'block' });
  test('the font arriving late never shows a third line @matrix', async ({ page }) => {
    let hold = false;
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route('**/*.woff2', async (route) => {
      if (hold) await held;
      await route.continue();
    });
    await seedPlans(page);
    const key = '29';
    await planPage(page, key);
    hold = true;
    await page.reload({ waitUntil: 'commit' });
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText(NAMES[key]!);
    expect(await page.evaluate(() => document.fonts.status), 'Inter is still on its way').toBe('loading');
    const before = await measure(title);
    holds(before, `${key}, stand-in font`);
    // A size observer reports each new height after layout and before that frame is drawn: what is painted.
    await title.evaluate((el) => {
      const seen: number[] = ((window as unknown as { titleLines: number[] }).titleLines = []);
      new ResizeObserver(() => seen.push(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight))).observe(el);
    });
    release();
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(async () => (await measure(title)).size, 'fitted again in Inter').not.toBe(before.size);
    const painted = await page.evaluate(() => new Promise<number[]>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r((window as unknown as { titleLines: number[] }).titleLines)))));
    expect(Math.max(...painted), `lines drawn: ${painted.join(', ')}`).toBeLessThanOrEqual(2.1);
    holds(await measure(title), `${key}, Inter`);
  });
});

// Measured before long names were sized to two lines: a short name must never change by a pixel.
const BEFORE: Record<string, number[]> = { '320 floor': [71.36, 45.607], 'iPhone SE': [83.625, 54.829], 'iPhone 15': [87.639, 57.847], 'iPhone 17 Pro Max': [96, 65.728] };
test('plan page: 10 and 28 characters keep the size they always had @matrix', async ({ page }) => {
  const want = BEFORE[test.info().project.name];
  test.skip(!want, 'sizes are recorded for the iPhones and the 320 floor');
  await seedPlans(page);
  for (const [i, key] of ['10', '28'].entries()) {
    const title = await planPage(page, key);
    expect((await measure(title)).size, `${key} characters`).toBeCloseTo(want![i]!, 2);
    await expect(title).not.toHaveAttribute('data-title-fit');
  }
});

test.describe('the reveal', () => {
  test.use({ intake: 'fresh' });
  const ANSWERS = { goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, experience: '1_2y', minutes: 45, easyOn: ['knees'], place: 'home', equipmentFor: 'home', equipment: [], days: 5 };

  test('a name of any length takes two lines at most when long, at 130% text too @matrix', async ({ page }) => {
    await drafted(page, 'reveal', ANSWERS);
    const title = page.getByTestId('reveal-plan-name');
    await expect(title).toHaveText('No Equipment 3 Day, easy on knees');
    await page.getByTestId('reveal-cta').locator('button').tap();
    await expect(page.getByTestId('day-card-title')).toBeVisible();
    // The plan it saved, renamed: the reveal shows a saved plan's own name.
    const mine = (await dbAll<{ source: string; definition: Record<string, unknown> }>(page, 'plans')).find((p) => p.source === 'generated')!;
    const open = async (key: string) => {
      const name = NAMES[key]!;
      await dbPut(page, { plans: [{ ...mine, name, definition: { ...mine.definition, name } }] });
      await page.goto('./#/settings');
      await page.evaluate((a) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'reveal', answers: a })), ANSWERS);
      await page.goto('./#/welcome');
      await page.reload();
      await expect(title).toHaveText(name);
    };
    const short: number[] = [];
    for (const key of Object.keys(NAMES)) {
      await open(key);
      const got = await measure(title);
      holds(got, `reveal, ${key}`);
      if (!LONG.includes(key)) short.push(got.size);
      if (Number(key) <= 48) expect(got.cut, `${key}: whole`).toBe(false);
      await shot(page, 'reveal', key);
    }
    // --text-mono-value, as ever: 7.4vw between 26 and 32 px.
    for (const size of short) expect(size).toBeCloseTo(Math.min(32, Math.max(26, page.viewportSize()!.width * 0.074)), 1);
    for (const key of ['45', '80', 'word']) {
      await open(key);
      await largestTextExact(page);
      holds(await measure(title), `reveal, ${key} at 130%`);
    }
  });
});
