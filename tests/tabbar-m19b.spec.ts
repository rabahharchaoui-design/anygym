import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { largestText } from './helpers/largeText';
import { insetsOf, simulateSafeAreas } from './helpers/layout';
import { pastIntake } from './helpers/quick';

// PLAN M19b (docs/ux-polish-m19.md): the Monolith tab bar. A line icon over a 12 to 13 pt word, the
// active tab white with the ice blue bar, the rest titanium, every tab at least 44 pt, the bar above
// the home indicator, Reduce Motion honoured even when it is switched on while the app is open.
// Phones: the 320 floor (320 x 568), iPhone SE, iPhone 15 (393 x 852, home indicator) and the 17 Pro Max.
const PHONES = ['320 floor', 'iPhone SE', 'iPhone 15', 'iPhone 17 Pro Max'];
const DIR = 'reports/monolith/m19b';
const NAMES = ['Today', 'Plan', 'Run', 'History', 'You'];

test.beforeEach(() => {
  test.skip(!PHONES.includes(test.info().project.name), 'M19b tab bar: the 320 floor and the three iPhones');
});

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const tab = (page: Page, name: string) => nav(page).getByRole('link', { name, exact: true });

async function open(page: Page) {
  await simulateSafeAreas(page);
  await pastIntake(page);
  await expect(tab(page, 'Today')).toHaveAttribute('aria-current', 'page');
  await page.waitForTimeout(300);
}

type Part = { x: number; y: number; w: number; h: number };
type TabMeasure = { link: Part; icon: Part; label: Part; clipped: boolean; size: number; color: string; iconColor: string };

/** Every tab's link, icon and word boxes, whether the word is cut, its size and colours. */
const measure = (page: Page): Promise<TabMeasure[]> =>
  nav(page)
    .getByRole('link')
    .evaluateAll((links) => {
      const box = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      };
      return links.map((a) => {
        const label = a.querySelector('span:last-child') as HTMLElement;
        const icon = a.querySelector('svg')!;
        const s = getComputedStyle(label);
        return { link: box(a), icon: box(icon), label: box(label), clipped: label.scrollWidth > label.clientWidth + 0.5, size: parseFloat(s.fontSize), color: s.color, iconColor: getComputedStyle(icon).color };
      });
    });

const inside = (a: Part, b: Part) => a.x >= b.x - 0.5 && a.y >= b.y - 0.5 && a.x + a.w <= b.x + b.w + 0.5 && a.y + a.h <= b.y + b.h + 0.5;
const overlap = (a: Part, b: Part) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

async function checkBar(page: Page, mode: string): Promise<TabMeasure[]> {
  const vp = page.viewportSize()!;
  const tabs = await measure(page);
  expect(tabs, mode).toHaveLength(5);
  await expect(nav(page).getByRole('link')).toHaveText(NAMES);
  tabs.forEach((t, i) => {
    const name = `${mode} ${NAMES[i]}`;
    expect(t.link.h, `${name}: 44 pt tall`).toBeGreaterThanOrEqual(44);
    expect(t.link.w, `${name}: 44 pt wide`).toBeGreaterThanOrEqual(44);
    expect(t.icon.w, `${name}: icon drawn`).toBeGreaterThanOrEqual(18);
    expect(inside(t.icon, t.link), `${name}: icon inside its tab`).toBe(true);
    expect(inside(t.label, t.link), `${name}: word inside its tab`).toBe(true);
    expect(t.clipped, `${name}: word not cut`).toBe(false);
    expect(t.label.x >= 0 && t.label.x + t.label.w <= vp.width, `${name}: word on screen`).toBe(true);
    expect(overlap(t.icon, t.label), `${name}: icon over the word, not on it`).toBe(false);
    expect(t.icon.y + t.icon.h, `${name}: icon above the word`).toBeLessThanOrEqual(t.label.y + 0.5);
    if (i > 0) {
      expect(overlap(t.link, tabs[i - 1]!.link), `${name}: no overlap with its neighbour`).toBe(false);
      expect(overlap(t.label, tabs[i - 1]!.label), `${name}: words apart`).toBe(false);
    }
    // The icon takes the word's colour: white when picked, titanium otherwise.
    expect(t.iconColor, `${name}: icon colour`).toBe(t.color);
  });
  // Docked to the bottom edge; every tab above the home indicator.
  const bar = (await nav(page).boundingBox())!;
  expect(Math.round(bar.y + bar.height), `${mode}: docked`).toBe(vp.height);
  const floor = vp.height - insetsOf().bottom;
  for (const t of tabs) expect(t.link.y + t.link.h, `${mode}: above the safe area`).toBeLessThanOrEqual(floor + 0.5);
  return tabs;
}

test('M19b five tabs: icon over word, whole, 44 pt, above the safe area, at normal and the largest text @matrix', async ({ page }) => {
  await open(page);
  const normal = await checkBar(page, 'normal');
  for (const t of normal) {
    expect(t.size, 'labels 12 to 13 pt').toBeGreaterThanOrEqual(12);
    expect(t.size, 'labels 12 to 13 pt').toBeLessThanOrEqual(13);
  }
  expect(normal[0]!.color, 'active: white').toBe('rgb(255, 255, 255)');
  for (const t of normal.slice(1)) expect(t.color, 'the rest: titanium').toBe('rgb(138, 144, 153)');
  await largestText(page);
  const large = await checkBar(page, 'largest');
  large.forEach((t, i) => expect(t.size, `${NAMES[i]}: never smaller at the largest text`).toBeGreaterThanOrEqual(normal[i]!.size));
});

/** The ice blue bar's centre sits over the tab named `name`. */
async function markOn(page: Page, name: string) {
  await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
  await expect(nav(page).locator('[data-pill]')).toHaveCount(1);
  await expect
    .poll(async () => {
      const m = (await nav(page).locator('[data-pill]').boundingBox())!;
      const l = (await tab(page, name).boundingBox())!;
      const c = m.x + m.width / 2;
      return c > l.x && c < l.x + l.width;
    })
    .toBe(true);
  // Polled: the spring may still be settling its last fraction of a pixel.
  await expect
    .poll(() =>
      nav(page)
        .locator('[data-pill]')
        .evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, color: getComputedStyle(el).backgroundColor };
        }),
    )
    .toEqual({ w: 20, h: 3, color: 'rgb(159, 211, 255)' });
}

test('M19b the active bar lands on the tapped tab, and stays after a reload @matrix', async ({ page }) => {
  await open(page);
  await markOn(page, 'Today');
  for (const name of ['Plan', 'Run', 'History', 'You', 'Today', 'History']) {
    await tab(page, name).tap();
    await markOn(page, name);
  }
  await page.reload();
  await markOn(page, 'History');
});

/** Taps `name` and records the mark's x on every frame for 600 ms: how many places it was drawn at. */
async function markPlaces(page: Page, name: string): Promise<number> {
  await page.evaluate(() => {
    const w = window as unknown as { __xs: number[] };
    w.__xs = [];
    const end = performance.now() + 600;
    const step = () => {
      const m = document.querySelector('nav[aria-label="Main"] [data-pill]');
      if (m) w.__xs.push(Math.round(m.getBoundingClientRect().x));
      if (performance.now() < end) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  await tab(page, name).tap();
  await page.waitForTimeout(700);
  await markOn(page, name);
  return page.evaluate(() => new Set((window as unknown as { __xs: number[] }).__xs).size);
}

const isReduced = (page: Page) => page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);

test('M19b Reduce Motion set before the app opens: the bar jumps, it never slides @matrix', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect(await isReduced(page)).toBe(true);
  expect(await markPlaces(page, 'History'), 'the old place and the new one only').toBeLessThanOrEqual(2);
  expect(await markPlaces(page, 'Plan')).toBeLessThanOrEqual(2);
});

test('M19b Reduce Motion switched on while the app is open: the next tap jumps @matrix', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page);
  // Motion on: the bar slides through the frames between (the control for the check below).
  expect(await markPlaces(page, 'History'), 'slides with motion on').toBeGreaterThan(2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await isReduced(page)).toBe(true);
  expect(await markPlaces(page, 'Plan'), 'jumps once Reduce Motion is on').toBeLessThanOrEqual(2);
  // And back: switched off again, it slides again.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  expect(await markPlaces(page, 'History')).toBeGreaterThan(2);
});

const ROUTES: Record<string, string> = { Today: '/', Plan: '/plans', Run: '/run', History: '/history', You: '/settings' };

test('M19b shots: each tab active, normal and the largest text @matrix', async ({ page }) => {
  await open(page);
  for (const name of NAMES) {
    await tab(page, name).tap();
    await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
    await page.waitForTimeout(500);
    await shotIn(page, DIR, `tab-${name.toLowerCase()}`);
  }
  // The largest text is applied once per fresh page (it scales what is drawn, so never twice).
  for (const name of NAMES) {
    await page.goto(`./#${ROUTES[name]}`);
    await page.reload();
    await expect(tab(page, name)).toHaveAttribute('aria-current', 'page');
    await page.waitForTimeout(600);
    await largestText(page);
    await shotIn(page, DIR, `tab-${name.toLowerCase()}-largest-text`);
  }
});

