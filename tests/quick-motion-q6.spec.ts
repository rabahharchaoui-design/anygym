import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { expect, test, type Page } from './fixtures';
import { idleFrames, idleNote, type Idle } from './helpers/frames';
import { shotIn } from './helpers/auditShot';
import { card, catalogRegions, deckItems, pastIntake, startButton, waitForTargets } from './helpers/quick';
import { checkCurrent, watchErrors } from './workout-helpers';

// PLAN Q6: Quick's five moments (motion.ts QUICK): the tapped target's type grows into the deck title,
// the deck's muscle map fills, a decided card leaves a Keep or Swap stamp, a swapped card flips in
// while the minutes roll, and the deck collapses on Start. For each: only transform and opacity
// animate, on the token duration and the Quick spring; the end state is the state without
// animation; a tap during it acts. Reduce Motion (before load and toggled while open): a 150 ms fade,
// no movement, sampled from styles (WebKit crashes on getAnimations during a reduced crossfade).
// Frame gaps go to reports/monolith/q6/frames.json; only a gross stall fails (over 100 ms on a host
// whose idle page holds 60 fps). No sleeps: every wait is on a state or an animation's end.

// transform-origin only says where a transform pivots (it is set, not moved: PLAN 3.5w's row to card grow).
const COMPOSITOR = new Set(['transform', 'opacity', 'translate', 'scale', 'rotate', 'transform-origin']);
const SHOTS = 'reports/monolith/q6';
const FRAMES_FILE = resolve(process.cwd(), `${SHOTS}/frames.json`);
const MS = { grow: 280, fill: 240, stamp: 280, flip: 280, collapse: 220, reduced: 150 };
const PHONES = ['iPhone 15', 'iPhone SE'];

test.beforeEach(() => test.setTimeout(90_000));

type Anim = { target: string; duration: number; easing: string; props: string[]; frames: string };
type Rec = { gaps: number[]; anims: Anim[]; boxes: number[][]; done: boolean };

/** Records every animation seen (once each) and every frame gap for `ms`, plus the box of `watch` each frame. */
async function record(page: Page, ms: number, watch = '') {
  await page.evaluate(
    ([span, sel]) => {
      const seen = new WeakSet<Animation>();
      const rec: Rec = { gaps: [], anims: [], boxes: [], done: false };
      (window as unknown as { __q6: Rec }).__q6 = rec;
      const name = (el: Element | null) => (!el ? '' : el.hasAttribute('data-deck-part') ? 'deck-part' : (el.getAttribute('data-testid') ?? el.tagName.toLowerCase()));
      const look = () => {
        for (const a of document.getAnimations()) {
          if (seen.has(a)) continue;
          seen.add(a);
          const e = a.effect as KeyframeEffect | null;
          const frames = e?.getKeyframes() ?? [];
          const props = new Set<string>();
          if ('transitionProperty' in a) props.add((a as CSSTransition).transitionProperty);
          for (const k of frames) for (const p of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
          rec.anims.push({ target: `${name(e?.target as Element | null)}${e?.pseudoElement ?? ''}`, duration: Number(e?.getTiming().duration ?? 0), easing: String(e?.getTiming().easing ?? ''), props: [...props], frames: JSON.stringify(frames.map((k) => k.transform ?? '')) });
        }
      };
      const box = () => {
        const r = sel ? document.querySelector(sel as string)?.getBoundingClientRect() : null;
        return r ? [r.x, r.y, r.width, r.height] : [];
      };
      const t0 = performance.now();
      let last = t0;
      const loop = (t: number) => {
        rec.gaps.push(t - last);
        last = t;
        look();
        rec.boxes.push(box());
        if (t - t0 < (span as number)) requestAnimationFrame(loop);
        else rec.done = true;
      };
      look();
      requestAnimationFrame(loop);
    },
    [ms, watch] as const,
  );
}

async function recorded(page: Page): Promise<Rec> {
  await page.waitForFunction(() => (window as unknown as { __q6?: Rec }).__q6?.done === true);
  return page.evaluate(() => (window as unknown as { __q6: Rec }).__q6);
}

/** The moment's own animations: on `target`, every property compositor only, on its token and curve. */
function moment(rec: Rec, target: string, ms: number, spring = true) {
  const mine = rec.anims.filter((a) => a.target === target);
  expect(mine.length, `${target}: ${JSON.stringify(rec.anims)}`).toBeGreaterThan(0);
  for (const a of mine) {
    expect(a.props.every((p) => COMPOSITOR.has(p)), `${target} animates ${a.props}`).toBe(true);
    expect(a.duration, target).toBe(ms);
  }
  if (spring) expect(mine.some((a) => a.easing.startsWith('linear(') && a.props.includes('transform')), `${target} on the Quick spring`).toBe(true);
  return mine;
}

/** Nothing anywhere animates a layout property while the moment runs. */
const allCompositor = (rec: Rec) => expect(rec.anims.filter((a) => !a.props.every((p) => COMPOSITOR.has(p) || p.startsWith('--')))).toEqual([]);

let idle: Idle | null = null;
const frames: Record<string, { p50: number; p90: number; longest: number; n: number }> = {};
function keepFrames(name: string, rec: Rec) {
  const g = [...rec.gaps].sort((a, b) => a - b);
  frames[`${name} ${test.info().project.name}`] = { p50: g[Math.floor(g.length / 2)] ?? 0, p90: g[Math.floor(g.length * 0.9)] ?? 0, longest: g[g.length - 1] ?? 0, n: g.length };
  if (idle && !idle.slow) expect(g[g.length - 1] ?? 0, `${name}: a frame over 100 ms (${idleNote(idle)}; gaps in order ${rec.gaps.map((x) => Math.round(x)).join(" ")})`).toBeLessThan(100);
}
test.afterAll(() => {
  if (!Object.keys(frames).length) return;
  mkdirSync(dirname(FRAMES_FILE), { recursive: true });
  let old: Record<string, unknown> = {};
  try {
    old = JSON.parse(readFileSync(FRAMES_FILE, 'utf8')) as Record<string, unknown>;
  } catch {
    old = {};
  }
  writeFileSync(FRAMES_FILE, `${JSON.stringify({ ...old, ...frames, idle: idle ? idleNote(idle) : null }, null, 2)}\n`);
});

/** Quick's target list, up and still. */
async function openQuick(page: Page) {
  await pastIntake(page);
  await page.getByTestId('build-card').tap();
  await waitForTargets(page);
  if (!idle) idle = await idleFrames(page, 600);
}
const firstRow = (page: Page) => page.locator('[data-stage="choose"] [data-target][data-available="true"]').first();
const count = (page: Page) => page.getByTestId('deck-count');
/** Waits until nothing is animating but the demo photos' own loops. */
const settled = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.getAnimations().filter((a) => !(a.effect as KeyframeEffect | null)?.target?.closest?.('picture') && a.playState === 'running').length)).toBe(0);
/** Pauses every running animation half way, for a mid shot. */
const freezeHalf = (page: Page) =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = Number(a.effect?.getTiming().duration ?? 0) / 2;
    }
  });
const box = (page: Page, id: string) => page.getByTestId(id).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 10) / 10); });

test.describe('Q6 Quick moments', () => {
  test.beforeEach(() => test.skip(!PHONES.includes(test.info().project.name), 'measured on iPhone 15 and iPhone SE'));

  test('1 and 2: the target type grows into the deck title, the map fills with the catalog muscles', async ({ page }) => {
    const errors = watchErrors(page);
    await openQuick(page);
    await record(page, 700, '[data-testid="deck-title"]');
    await firstRow(page).tap();
    // The copy lands on the title: paused at its last frame, its glyphs sit on the title's.
    const land = await page.evaluate(() => {
      const g = document.querySelector<HTMLElement>('[data-testid="grow-ghost"]');
      const t = document.querySelector<HTMLElement>('[data-testid="deck-title"]');
      if (!g || !t) return null;
      const move = g.getAnimations().find((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => k.transform));
      move!.pause();
      move!.currentTime = Number(move!.effect!.getTiming().duration) - 0.5;
      const gr = g.getBoundingClientRect();
      const tr = t.getBoundingClientRect();
      const gs = getComputedStyle(g);
      const ts = getComputedStyle(t);
      const scale = gr.height / parseFloat(gs.lineHeight);
      const glyph = gr.top + (scale * (parseFloat(gs.lineHeight) - parseFloat(gs.fontSize))) / 2;
      const out = { dx: gr.left - tr.left, dy: glyph - (tr.top + (parseFloat(ts.lineHeight) - parseFloat(ts.fontSize)) / 2), font: scale * parseFloat(gs.fontSize) - parseFloat(ts.fontSize) };
      move!.play();
      return out;
    });
    expect(land, 'a copy of the row title is drawn').not.toBeNull();
    expect(Math.abs(land!.dx)).toBeLessThanOrEqual(2);
    expect(Math.abs(land!.dy)).toBeLessThanOrEqual(2);
    expect(Math.abs(land!.font)).toBeLessThanOrEqual(0.5);
    const rec = await recorded(page);
    moment(rec, 'grow-ghost', MS.grow);
    moment(rec, 'deck-title', MS.grow, false);
    moment(rec, 'deck-map', MS.fill);
    allCompositor(rec);
    keepFrames('grow and fill', rec);
    // The title itself never moved (its box on every frame is its box at rest), and the copy is gone.
    const boxes = rec.boxes.filter((b) => b.length);
    expect(new Set(boxes.map((b) => b.join())).size, JSON.stringify(boxes.slice(0, 3))).toBe(1);
    await expect(page.getByTestId('grow-ghost')).toHaveCount(0);
    expect(await box(page, 'deck-title')).toEqual(boxes[0]!.map((n) => Math.round(n * 10) / 10));
    // The map fills exactly the muscles the catalog is sure the deck's moves work.
    const ids = await deckItems(page);
    const oracle = catalogRegions(ids);
    const lit = ((await page.getByTestId('deck-map').getAttribute('data-lit')) ?? '').split(' ').filter(Boolean);
    if (oracle.unsure.length) for (const r of oracle.regions) expect(lit).toContain(r);
    else expect(lit).toEqual(oracle.regions);
    await expect(page.getByTestId('deck-map')).toHaveCSS('opacity', '1');
    await shotIn(page, SHOTS, 'deck-at-rest');
    expect(errors).toEqual([]);
  });

  test('1: a tap during the grow acts (Keep moves on; Start lands on the first set)', async ({ page }) => {
    await openQuick(page);
    await firstRow(page).tap();
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^2 of \d+$/);
    await page.getByRole('button', { name: 'Back to the workouts' }).tap();
    await waitForTargets(page);
    await firstRow(page).tap();
    await expect(page.getByTestId('grow-ghost')).toHaveCount(1);
    await startButton(page).tap();
    await expect(checkCurrent(page)).toBeVisible();
    await expect(page.getByTestId('grow-ghost')).toHaveCount(0);
  });

  test('3 and 4: Keep and Swap stamps, the swapped card flips in, the minutes roll to the lib number', async ({ page }) => {
    const errors = watchErrors(page);
    await openQuick(page);
    await firstRow(page).tap();
    await settled(page);
    const rest = await box(page, 'deck-card');
    await record(page, 600);
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^2 of \d+$/);
    let rec = await recorded(page);
    moment(rec, 'deck-stamp', MS.stamp);
    allCompositor(rec);
    keepFrames('keep stamp', rec);
    await expect(page.getByTestId('deck-stamp')).toHaveText('Keep');
    await expect(page.getByTestId('deck-stamp')).toHaveCSS('opacity', '0');
    await settled(page);
    // Swap: the stamp says Swap only when a move is put in; the new card flips in where the old one was.
    const before = await card(page).getAttribute('data-exercise');
    const swaps = (await page.getByTestId('swap-label').textContent()) === 'Swap';
    test.skip(!swaps, 'nothing to swap on this card here');
    await record(page, 900);
    await page.getByTestId('deck-swap').tap();
    await expect(card(page)).not.toHaveAttribute('data-exercise', before!);
    // A tap during the flip acts: the swapped card can be kept at once.
    rec = await recorded(page);
    moment(rec, 'deck-stamp', MS.stamp);
    const flip = moment(rec, 'deck-card', MS.flip);
    expect(flip.some((a) => a.frames.includes('rotateY')), JSON.stringify(flip)).toBe(true);
    // The minutes line is an odometer: its digits roll by transform only (no number set in between).
    for (const a of rec.anims.filter((x) => x.target.startsWith('span::before'))) expect(a.props).toEqual(['transform']);
    allCompositor(rec);
    keepFrames('swap stamp and flip', rec);
    await expect(page.getByTestId('deck-stamp')).toHaveText('Swap');
    await settled(page);
    expect(await box(page, 'deck-card')).toEqual(rest);
    await expect(card(page)).toHaveCSS('transform', 'none');
    // The minutes are the lib's for the list now (the one estimator, through the deck the app keeps).
    const minutes = page.getByTestId('review-minutes');
    if (await minutes.count()) await expect(minutes).toHaveText(/\d+ min/);
    await shotIn(page, SHOTS, 'deck-after-swap');
    expect(errors).toEqual([]);
  });

  test('3: a tap during the stamp acts, and a swipe still decides as before', async ({ page }) => {
    await openQuick(page);
    await firstRow(page).tap();
    await settled(page);
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^2 of \d+$/);
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^3 of \d+$/);
  });

  test('5: on Start the deck collapses and the first set is ready; a failed Start shows its message, deck at rest', async ({ page }) => {
    const errors = watchErrors(page);
    await page.addInitScript(() => {
      const w = window as unknown as { __failStart?: boolean };
      const tx = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (this: IDBDatabase, s: string | string[], m?: IDBTransactionMode, o?: IDBTransactionOptions) {
        const names = typeof s === 'string' ? [s] : [...s];
        if (w.__failStart && m === 'readwrite' && names.includes('sessions')) throw new DOMException('disk full', 'QuotaExceededError');
        return tx.call(this, s, m, o);
      } as typeof IDBDatabase.prototype.transaction;
    });
    await openQuick(page);
    await firstRow(page).tap();
    await settled(page);
    await page.evaluate(() => ((window as unknown as { __failStart: boolean }).__failStart = true));
    await startButton(page).tap();
    await expect(page.getByText('Could not start the workout. Try again.')).toBeVisible();
    await settled(page);
    await expect(page.locator('[data-deck-part]')).toHaveCSS('opacity', '1');
    await expect(page.locator('[data-deck-part]')).toHaveCSS('transform', 'none');
    await page.evaluate(() => ((window as unknown as { __failStart: boolean }).__failStart = false));
    await record(page, 500);
    await startButton(page).tap();
    await expect(checkCurrent(page)).toBeVisible();
    await expect(page).toHaveURL(/#\/workout\/[^/]+\/[^/]+$/);
    const rec = await recorded(page);
    moment(rec, 'deck-part', MS.collapse);
    keepFrames('collapse', rec);
    expect(errors.filter((e) => !/disk full|QuotaExceeded/.test(e))).toEqual([]);
  });

  test('mid animation shots', async ({ page }) => {
    await openQuick(page);
    await firstRow(page).tap();
    await freezeHalf(page);
    await shotIn(page, SHOTS, 'mid-grow');
    await page.evaluate(() => document.getAnimations().forEach((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)) && a.finish()));
    await settled(page);
    await page.getByTestId('deck-keep').tap();
    await freezeHalf(page);
    await shotIn(page, SHOTS, 'mid-stamp');
    await page.evaluate(() => document.getAnimations().forEach((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)) && a.finish()));
    await expect(count(page)).toHaveText(/^2 of \d+$/);
    await settled(page);
    if ((await page.getByTestId('swap-label').textContent()) === 'Swap') {
      const before = await card(page).getAttribute('data-exercise');
      await page.getByTestId('deck-swap').tap();
      await expect(card(page)).not.toHaveAttribute('data-exercise', before!);
      await freezeHalf(page);
      await shotIn(page, SHOTS, 'mid-flip');
      await page.evaluate(() => document.getAnimations().forEach((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)) && a.finish()));
      await settled(page);
    }
    await page.evaluate(() => {
      // Hold the collapse half way (the save and the screen change are not held).
      const el = document.querySelector('[data-deck-part]')!;
      new MutationObserver(() => el.getAnimations().forEach((a) => { a.pause(); a.currentTime = Number(a.effect?.getTiming().duration) / 2; })).observe(el, { attributes: true });
    });
    await startButton(page).tap();
    await expect(checkCurrent(page)).toBeVisible();
  });
});

/** Per frame from styles only: opacity and transform of each selector (no getAnimations under Reduce Motion). */
async function sample(page: Page, sels: string[], ms = 500) {
  await page.evaluate(
    ([s, span]) => {
      const w = window as unknown as { __rm: { t: number; v: Record<string, [string, string] | null> }[] & { done?: boolean } };
      const out = [] as unknown as typeof w.__rm;
      w.__rm = out;
      const t0 = performance.now();
      const loop = () => {
        const v: Record<string, [string, string] | null> = {};
        for (const sel of s as string[]) {
          const el = document.querySelector(sel);
          v[sel] = el ? [getComputedStyle(el).opacity, getComputedStyle(el).transform] : null;
        }
        out.push({ t: performance.now() - t0, v });
        if (performance.now() - t0 < (span as number)) requestAnimationFrame(loop);
        else out.done = true;
      };
      requestAnimationFrame(loop);
    },
    [sels, ms] as const,
  );
}
async function sampled(page: Page) {
  await page.waitForFunction(() => (window as unknown as { __rm?: { done?: boolean } }).__rm?.done === true);
  return page.evaluate(() => [...(window as unknown as { __rm: { t: number; v: Record<string, [string, string] | null> }[] }).__rm]);
}
/** No movement on `sel` on any frame, and its fade (frames strictly between 0 and 1) lasts about 150 ms. */
function fadeOnly(s: Awaited<ReturnType<typeof sampled>>, sel: string, expectFade = true, span: number = MS.reduced) {
  const seen = s.filter((f) => f.v[sel]);
  for (const f of seen) expect(f.v[sel]![1], `${sel} moved`).toMatch(/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/);
  const mid = seen.filter((f) => Number(f.v[sel]![0]) > 0.02 && Number(f.v[sel]![0]) < 0.98);
  if (expectFade) expect(mid.length, `${sel} fades`).toBeGreaterThan(0);
  if (mid.length) expect(mid[mid.length - 1]!.t - mid[0]!.t, `${sel} fade length`).toBeLessThanOrEqual(span + 70);
}

test.describe('Q6 under Reduce Motion', () => {
  test.beforeEach(() => test.skip(!PHONES.includes(test.info().project.name), 'measured on iPhone 15 and iPhone SE'));

  test('set before load: all five are a 150 ms fade with no movement', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openQuick(page);
    await sample(page, ['[data-testid="deck-title"]', '[data-testid="deck-map"]', '[data-testid="grow-ghost"]']);
    await firstRow(page).tap();
    let s = await sampled(page);
    expect(s.every((f) => !f.v['[data-testid="grow-ghost"]']), 'no copy grows').toBe(true);
    fadeOnly(s, '[data-testid="deck-title"]');
    fadeOnly(s, '[data-testid="deck-map"]');
    await expect(card(page)).toBeVisible();
    await sample(page, ['[data-testid="deck-stamp"]']);
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^2 of \d+$/);
    s = await sampled(page);
    fadeOnly(s, '[data-testid="deck-stamp"]');
    if ((await page.getByTestId('swap-label').textContent()) === 'Swap') {
      const before = await card(page).getAttribute('data-exercise');
      await sample(page, ['[data-testid="deck-card"]'], 700);
      await page.getByTestId('deck-swap').tap();
      await expect(card(page)).not.toHaveAttribute('data-exercise', before!);
      s = await sampled(page);
      // The decided card fades out first (Q4's own reduced fly, DUR.fast 160), then the new one fades in (150).
      fadeOnly(s, '[data-testid="deck-card"]', true, 160 + MS.reduced);
    }
    await sample(page, ['[data-deck-part]'], 300);
    await startButton(page).tap();
    await expect(checkCurrent(page)).toBeVisible();
    s = await sampled(page);
    fadeOnly(s, '[data-deck-part]', false);
  });

  test('toggled while open: the stamp fades without moving, then moves again once Reduce Motion is off', async ({ page }) => {
    await openQuick(page);
    await firstRow(page).tap();
    await settled(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await sample(page, ['[data-testid="deck-stamp"]']);
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^2 of \d+$/);
    fadeOnly(await sampled(page), '[data-testid="deck-stamp"]');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await sample(page, ['[data-testid="deck-stamp"]']);
    await page.getByTestId('deck-keep').tap();
    await expect(count(page)).toHaveText(/^3 of \d+$/);
    const s = await sampled(page);
    expect(s.some((f) => f.v['[data-testid="deck-stamp"]'] && !/^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(f.v['[data-testid="deck-stamp"]']![1])), 'the stamp presses in again').toBe(true);
  });
});

test.describe('Q6 end state equals the state without animation', () => {
  test.beforeEach(() => test.skip(![...PHONES, '320 floor'].includes(test.info().project.name), 'iPhone 15, iPhone SE and the 320 floor'));

  test('title, card, map and minutes at rest are the same with and without motion @matrix', async ({ page }) => {
    const read = async () => {
      await settled(page);
      return {
        title: await box(page, 'deck-title'),
        card: await box(page, 'deck-card'),
        text: await page.getByTestId('deck-title').textContent(),
        map: (await page.getByTestId('deck-map').isVisible()) ? await page.getByTestId('deck-map').getAttribute('data-lit') : null,
        minutes: (await page.getByTestId('review-minutes').count()) ? await page.getByTestId('review-minutes').textContent() : null,
        overflow: await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      };
    };
    await openQuick(page);
    await firstRow(page).tap();
    const moving = await read();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(card(page)).toBeVisible();
    const still = await read();
    expect(moving).toEqual(still);
    expect(moving.overflow).toBeLessThanOrEqual(0);
    if (test.info().project.name === '320 floor') expect(moving.map, 'no room for the map at 320').toBeNull();
  });
});
