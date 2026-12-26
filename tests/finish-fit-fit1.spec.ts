// PLAN FIT1 (FIN-FIT, G Dec 17; SPEC 17.2): the finish screen is a glance screen. The first screen,
// with no scroll, holds the headline, Total lifted (and "+X% vs last time"), Sets and Time side by
// side, the week ring, the XP gain with its level and bar, and when present the PR line(s) and the new
// badge(s), with Done and Share pinned and nothing under the bar. Three tiers (orchestrator):
//   (a) a plain workout (no PR, no badge, no level up, the list collapsed) does not scroll at all;
//   (b) a rich workout (2 PRs, a new badge, a level up, a streak): every first screen piece ends above
//       the pinned bar's top without scrolling;
//   (c) the largest text: scrolled to the end, the last piece ends above the bar's top.
// The finish screen is a fixed frame whose <main> scrolls, so "the page scrolls" is measured on that
// <main> (and on the document, which must never scroll either).
// Shots (SHOTS_EVIDENCE=1 only): reports/fit/finish-<FIT_SHOT|after>-<scene>-<device>.png.
import { appendFileSync, mkdirSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { largestTextExact } from './helpers/largeText';
import { isEvidenceRun } from './helpers/evidence';
import { finishPlanDay } from './helpers/finishPlanDay';
import { dbAll, dbPut } from './workout-helpers';
import { BADGE_IDS } from '../src/lib/badges';

const PHONES = ['iPhone SE', 'iPhone 15', 'iPhone 17 Pro Max'];
// The fit is checked on the three iPhones G named; the other projects skip it (the reason names them).
const onlyPhones = () => test.skip(!PHONES.includes(test.info().project.name), `runs in ${PHONES.join(', ')}`);
const MIN = 60_000;
const DAY = 86_400_000;
const SQUAT = 'barbell-back-squat';
const BENCH = 'barbell-incline-bench-press';
/** A long name that wraps on a PR row ("Barbell Straight Leg Romanian Deadlift"). */
const RDL = 'barbell-straight-leg-romanian-deadlift';
const bar = (total: number) => ({
  kind: 'barbell',
  unit: 'lb',
  total,
  barWeight: 45,
  perSide: [],
});

/** Noon, `days` days after this week's Monday (negative: weeks back), phone time. */
const weekNoon = (days: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + days);
  return d.getTime();
};

type Scene = 'plain' | 'rich' | 'long';

/**
 * plain: three earlier workouts a week apart (no streak), the same lifts at the same weight (no PR, no
 *   percent), every badge owned: 390 XP before, 520 after, level 2 both (lib/xp: level 2 at 150, 3 at 550).
 * rich: three workouts last week (the goal of 3 reached: a 1 week streak), then squat and bench 20 lb
 *   heavier (2 PRs, +14%), every badge owned but new-pr (one new badge): 390 XP before, 620 after (level 3).
 * long: rich with the bench swapped for a lift with a long name, so the first PR row wraps.
 */
async function seed(page: Page, scene: Scene): Promise<string> {
  await page.goto('./');
  await expect.poll(async () => (await dbAll<{ id: string; isActive?: boolean }>(page, 'gyms')).find((g) => g.isActive)?.id ?? null).not.toBeNull();
  const gymId = (await dbAll<{ id: string; isActive?: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
  const sessions: unknown[] = [];
  const sets: unknown[] = [];
  const lifts = scene === 'long' ? [RDL, SQUAT] : [SQUAT, BENCH];
  const add = (id: string, start: number, weight: number, perLift: number) => {
    sessions.push({
      id,
      gymId,
      startedAt: start,
      endedAt: start + 48 * MIN,
      imported: false,
      exerciseIds: lifts,
    });
    lifts.forEach((ex, e) => {
      for (let i = 0; i < perLift; i++)
        sets.push({
          id: `${id}-${e}-${i}`,
          sessionId: id,
          exerciseId: ex,
          order: e * perLift + i,
          kind: 'work',
          uncertain: false,
          reps: 5,
          load: bar(weight),
        });
    });
  };
  const now = Date.now();
  let owned: string[] = [...BADGE_IDS];
  let open: string;
  if (scene === 'plain') {
    add('fit-p1', now - 17 * DAY, 135, 3);
    add('fit-p2', now - 10 * DAY, 135, 3);
    add('fit-before', now - 3 * DAY, 135, 3);
    add('fit-plain', now - 60 * MIN, 135, 3);
    open = 'fit-plain';
  } else {
    add('fit-w1', weekNoon(-6), 135, 3);
    add('fit-w2', weekNoon(-5), 135, 3);
    add('fit-w3', weekNoon(-4), 135, 3);
    add('fit-rich', now - 60 * MIN, 155, 3);
    owned = owned.filter((id) => id !== 'new-pr');
    open = 'fit-rich';
  }
  const badges = owned.map((id) => ({
    id,
    earnedAt: now - 7 * DAY,
    sessionId: 'fit-old',
  }));
  await dbPut(page, { sessions, sets, badges });
  await page.reload();
  return open;
}

const main = (page: Page) => page.getByTestId('finish-screen');

/**
 * The screen is its own download with its own style sheet: measure once that has applied (the frame
 * fixed, the summary its own scroller). Under load WebKit can draw a frame before it does.
 */
const styled = (page: Page) => expect.poll(() => main(page).evaluate((el) => `${getComputedStyle(el.parentElement!).position} ${getComputedStyle(el).overflowY}`)).toBe('fixed auto');

async function openFinish(page: Page, id: string) {
  await page.goto(`./#/workout/${id}/done`);
  await settle(page);
}

/** The end state, styled, nothing running. */
async function settle(page: Page) {
  await expect(main(page)).toBeVisible();
  await expect.poll(() => main(page).getAttribute('data-phase'), { timeout: 15_000 }).toBe('end');
  await styled(page);
  await expect.poll(() => main(page).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
}

/** The scroll numbers: the summary's own scroller and the document. */
const scrollOf = (page: Page) =>
  page.evaluate(() => {
    const m = document.querySelector<HTMLElement>('[data-testid="finish-screen"]')!;
    const d = document.scrollingElement!;
    return {
      mainScroll: m.scrollHeight,
      mainHeight: m.clientHeight,
      docScroll: d.scrollHeight,
      innerHeight,
    };
  });

/** Bottom edges (in the viewport, no scroll) of the first screen pieces against the pinned bar's top. */
const firstScreen = (page: Page, ids: string[]) =>
  page.evaluate((list) => {
    const barTop = document.querySelector('[data-testid="finish-bar"]')!.getBoundingClientRect().top;
    return list.map((sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      const r = el?.getBoundingClientRect();
      return {
        sel,
        bottom: r ? Math.round(r.bottom * 10) / 10 : null,
        barTop: Math.round(barTop * 10) / 10,
      };
    });
  }, ids);

async function noScroll(page: Page) {
  const s = await scrollOf(page);
  expect(s.mainScroll, 'the summary does not scroll').toBeLessThanOrEqual(s.mainHeight);
  expect(s.docScroll, 'the document does not scroll').toBeLessThanOrEqual(s.innerHeight);
}

async function aboveBar(page: Page, ids: string[]) {
  for (const p of await firstScreen(page, ids)) {
    expect(p.bottom, `${p.sel} drawn`).not.toBeNull();
    expect(p.bottom!, `${p.sel} above the bar`).toBeLessThanOrEqual(p.barTop);
  }
}

const device = () => test.info().project.name.replace(/ /g, '-');

const FIRST_RICH = [
  '[data-testid="finish-hero"]',
  '[data-testid="finish-title"]',
  '[data-testid="finish-total"]',
  '[data-testid="finish-vs-last"]',
  '[data-testid="finish-sets"]',
  '[data-testid="finish-duration"]',
  '[data-testid="finish-week"]',
  '[data-testid="finish-xp-gain"]',
  '[data-testid="finish-xp-level"]',
  '[data-testid="finish-xp-bar"]',
  '[data-testid="finish-pr"]',
  '[data-testid="finish-badge"]',
];

async function evidence(page: Page, scene: string) {
  await expect(main(page)).toHaveAttribute('data-phase', 'end');
  const s = await scrollOf(page);
  const shown = await page.evaluate(() =>
    ['finish-pr', 'finish-badge', 'finish-xp-reached', 'finish-streak', 'finish-vs-last'].map((t) => `${t.slice(7)}=${document.querySelectorAll(`[data-testid="${t}"]`).length}`).join(' '),
  );
  // How tall the content really is (scrollHeight never reads less than the box): the last piece's bottom.
  const content = await main(page).evaluate((m) => {
    const last = m.lastElementChild!.getBoundingClientRect().bottom - m.getBoundingClientRect().top + m.scrollTop;
    return Math.round(last + parseFloat(getComputedStyle(m).paddingBottom));
  });
  // The lowest first screen piece against the bar's top: the room left on the first screen.
  const room = (await firstScreen(page, FIRST_RICH)).filter((p) => p.bottom !== null).reduce((a, p) => (p.bottom! > a.bottom! ? p : a));
  const line = `FIT ${test.info().project.name} ${scene}: main ${s.mainScroll} / ${s.mainHeight} (content ${content}), document ${s.docScroll} / ${s.innerHeight}, lowest first screen piece ${room.sel.slice(14, -2)} ends ${room.bottom}, bar top ${room.barTop} (${shown})`;
  console.log(line);
  if (!isEvidenceRun()) return;
  const when = process.env.FIT_SHOT ?? 'after';
  mkdirSync('reports/fit', { recursive: true });
  appendFileSync(`/tmp/fit1-numbers-${when}.txt`, `${line}\n`);
  await page.screenshot({
    path: `reports/fit/finish-${when}-${scene}-${device()}.png`,
  });
}


/** Four more finished workouts today, so the week is past any goal the seed has. */
async function fourMoreThisWeek(page: Page) {
  const sessions = await dbAll<Record<string, unknown> & { id: string; startedAt: number }>(page, 'sessions');
  const sets = await dbAll<Record<string, unknown> & { id: string; sessionId: string }>(page, 'sets');
  const last = [...sessions].sort((a, b) => b.startedAt - a.startedAt)[0]!;
  const copies = [1, 2, 3, 4].map((n) => ({ ...last, id: `fit-more-${n}`, startedAt: last.startedAt - n * 60_000 }));
  await dbPut(page, { sessions: copies, sets: copies.flatMap((c) => sets.filter((x) => x.sessionId === last.id).map((x) => ({ ...x, id: `${c.id}-${x.id}`, sessionId: c.id }))) });
  await page.reload();
}

/** The least room between any word in the ring (its ink, not its line box) and the inside of the arc, in pt. */
const ringClearance = (page: Page) =>
  page.evaluate(() => {
    const ring = document.querySelector<HTMLElement>('[data-testid="finish-week"] [role="img"]')!;
    const r = ring.getBoundingClientRect();
    const track = ring.querySelector<HTMLElement>('[data-round="ok"]')!;
    const inner = r.width / 2 - parseFloat(getComputedStyle(track).borderTopWidth);
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2];
    let least = Infinity;
    const seen: string[] = [];
    const walk = document.createTreeWalker(ring, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent!.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const size = parseFloat(getComputedStyle(n.parentElement!).fontSize);
      for (const b of range.getClientRects()) {
        // Inter: the baseline is 80% down its box; capitals and ascenders are 0.74 em tall, no word here goes under it.
        const base = b.top + b.height * 0.8;
        for (const x of [b.left, b.right]) for (const y of [base - size * 0.74, base]) {
          const room = inner - Math.hypot(x - cx, y - cy);
          least = Math.min(least, room);
          seen.push(`${n.textContent!.trim()} at ${(x - cx).toFixed(1)},${(y - cy).toFixed(1)} room ${room.toFixed(1)}`);
        }
      }
    }
    return { least: Math.round(least * 10) / 10, seen };
  });

test.describe('FIT1: the finish screen fits one screen', () => {
  test.beforeEach(() => onlyPhones());
  test.use({ reducedMotion: 'reduce' });

  test('(a) a plain workout does not scroll at all', async ({ page }) => {
    const id = await seed(page, 'plain');
    await openFinish(page, id);
    for (const none of ['finish-pr', 'finish-badge', 'finish-xp-reached', 'finish-streak', 'finish-vs-last']) await expect(page.getByTestId(none)).toHaveCount(0);
    await expect(page.getByTestId('finish-exercises-toggle')).toHaveAttribute('aria-expanded', 'false');
    const s = await scrollOf(page);
    expect(s.mainScroll, 'the summary does not scroll').toBeLessThanOrEqual(s.mainHeight);
    expect(s.docScroll, 'the document does not scroll').toBeLessThanOrEqual(s.innerHeight);
    // Every first screen piece above the bar (the plain set of them).
    for (const p of await firstScreen(
      page,
      FIRST_RICH.filter((x) => !/vs-last|finish-pr|finish-badge/.test(x)),
    )) {
      expect(p.bottom, `${p.sel} drawn`).not.toBeNull();
      expect(p.bottom!, `${p.sel} above the bar`).toBeLessThanOrEqual(p.barTop);
    }
    await evidence(page, 'plain');
  });

  test('(b) a rich workout: every first screen piece above the pinned bar, no scroll', async ({ page }) => {
    const id = await seed(page, 'rich');
    await openFinish(page, id);
    await expect(page.getByTestId('finish-pr')).toHaveCount(2);
    await expect(page.getByTestId('finish-badge')).toHaveCount(1);
    await expect(page.getByTestId('finish-xp-reached')).toHaveCount(1);
    await expect(page.getByTestId('finish-streak')).toBeVisible();
    await expect(page.getByTestId('finish-vs-last')).toHaveText('+14% vs last time');
    expect(await main(page).evaluate((el) => el.scrollTop)).toBe(0);
    for (const p of await firstScreen(page, FIRST_RICH)) {
      expect(p.bottom, `${p.sel} drawn`).not.toBeNull();
      expect(p.bottom!, `${p.sel} above the bar`).toBeLessThanOrEqual(p.barTop);
    }
    await evidence(page, 'rich');
  });

  // Round 2 (orchestrator, Dec 17): on a plan day the pinned bar also carries "Next up" (about 50 pt more).
  test('(d) a plain plan day (Next up in the bar) does not scroll at all', async ({ page }) => {
    await finishPlanDay(page, false);
    await settle(page);
    for (const none of ['finish-pr', 'finish-badge', 'finish-xp-reached', 'finish-streak']) await expect(page.getByTestId(none)).toHaveCount(0);
    await noScroll(page);
    await aboveBar(page, FIRST_RICH.filter((x) => !/vs-last|finish-pr|finish-badge/.test(x)));
    await evidence(page, 'plan-plain');
  });

  test('(e) a rich plan day (2 PRs, a badge, a level up): every first screen piece above the bar, the first PR row too', async ({ page }) => {
    await finishPlanDay(page, true);
    await settle(page);
    await expect(page.getByTestId('finish-pr')).toHaveCount(2);
    await expect(page.getByTestId('finish-badge')).toHaveCount(1);
    await expect(page.getByTestId('finish-xp-reached')).toHaveCount(1);
    expect(await main(page).evaluate((el) => el.scrollTop)).toBe(0);
    // No "+X% vs last time" here: the last time was a Quick workout, not this plan day (SPEC 17.2).
    await evidence(page, 'plan-rich');
    await aboveBar(page, FIRST_RICH.filter((x) => !/vs-last/.test(x)));
  });

  test('(f) a PR name that wraps to two lines still ends above the bar', async ({ page }) => {
    const id = await seed(page, 'long');
    await openFinish(page, id);
    const first = page.getByTestId('finish-pr').first();
    await expect(first).toContainText('Barbell Straight Leg Romanian Deadlift');
    await evidence(page, 'long-pr');
    await aboveBar(page, FIRST_RICH);
  });

  test('(c) the largest text: scrolled to the end, nothing under the bar', async ({ page }) => {
    const id = await seed(page, 'rich');
    await openFinish(page, id);
    await largestTextExact(page);
    await page.getByTestId('finish-exercises-toggle').tap();
    await expect(page.getByTestId('finish-exercise').first()).toBeVisible();
    await main(page).evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect.poll(() => main(page).evaluate((el) => Math.abs(el.scrollTop + el.clientHeight - el.scrollHeight) <= 1)).toBe(true);
    const r = await page.evaluate(() => {
      const root = document.querySelector('[data-testid="finish-screen"]')!;
      const kids = Array.from(root.querySelectorAll<HTMLElement>('*')).filter((el) => el.getBoundingClientRect().height > 0);
      const last = Math.max(...kids.map((el) => el.getBoundingClientRect().bottom));
      return {
        last,
        barTop: document.querySelector('[data-testid="finish-bar"]')!.getBoundingClientRect().top,
      };
    });
    expect(r.last, 'the last piece ends above the bar').toBeLessThanOrEqual(r.barTop + 0.5);
    if (isEvidenceRun())
      await page.screenshot({
        path: `reports/fit/finish-${process.env.FIT_SHOT ?? 'after'}-largest-end-${device()}.png`,
      });
  });

  test('the celebration still lands on the compact end state (a tap skips to it)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const id = await seed(page, 'plain');
    await page.goto(`./#/workout/${id}/done`);
    await expect.poll(() => main(page).getAttribute('data-phase')).toBe('play');
    await main(page).tap();
    await expect.poll(() => main(page).getAttribute('data-phase')).toBe('end');
    await expect.poll(() => main(page).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
    await styled(page);
    const s = await scrollOf(page);
    expect(s.mainScroll).toBeLessThanOrEqual(s.mainHeight);
  });
});

test.describe('FIT1: the week ring @matrix', () => {
  test.use({ reducedMotion: 'reduce' });

  // First-time user review, Dec 26: "this week" ran into the ring on a short phone, and over it at the largest text.
  for (const state of ['1 of 3', 'over the goal'] as const) {
    test(`(g) the week ring's words stay clear of its arc at both text sizes (${state})`, async ({ page }) => {
      const id = await seed(page, 'plain');
      if (state === 'over the goal') await fourMoreThisWeek(page);
      await openFinish(page, id);
      await expect(page.getByTestId('finish-week')).toContainText(state === '1 of 3' ? /\d of \d/ : 'workouts');
      if (state === 'over the goal') {
        // Safari draws a gap before a period that is a text node of its own ("met ."): the line is one piece.
        await expect(page.getByTestId('finish-week-complete')).toHaveText(/^Goal of \d met\.$/);
        expect(await page.getByTestId('finish-week-complete').evaluate((el) => el.childNodes.length)).toBe(1);
      }
      const normal = await ringClearance(page);
      expect(normal.least, `at the normal size: ${normal.seen.join('; ')}`).toBeGreaterThanOrEqual(1.5);
      await largestTextExact(page);
      const large = await ringClearance(page);
      expect(large.least, `at the largest text: ${large.seen.join('; ')}`).toBeGreaterThanOrEqual(1.5);
      const ring = (await page.getByTestId('finish-week').boundingBox())!;
      const time = (await page.getByTestId('finish-duration').boundingBox())!;
      expect(time.x + time.width, 'the ring grows beside Time, not over it').toBeLessThanOrEqual(ring.x);
      expect(ring.x + ring.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    });
  }
});
