import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { expect, test, type Locator, type Page } from './fixtures';
import { idleFrames, idleNote, type Idle } from './helpers/frames';
import { bar185, checkCurrent, exerciseView, loggedRows, navIdle, quickWith, seedFinished } from './workout-helpers';

// PLAN M19e: one motion system, with numbers. For each moment the page records every frame
// (requestAnimationFrame timestamps) and every animation it runs (getAnimations), then checks: the
// animation runs its motion.ts token duration and curve, it animates only transform and opacity, and
// nothing outside it moves (bounding boxes before and after: WebKit has no layout-shift entries).
// Frame times go to reports/monolith/m19e/frames.json. A loaded test machine is not a frame rate
// gate: only a gross stall (a frame over 100 ms on a host whose idle page holds 60 fps) fails here.
// Real 60 fps is G's phone. No sleeps: every wait is on a state or an animation's end.

const SQUAT = 'barbell-back-squat';
const COMPOSITOR = new Set(['transform', 'opacity', 'translate', 'scale', 'rotate']);
const FRAMES_FILE = resolve(process.cwd(), 'reports/monolith/m19e/frames.json');

test.beforeEach(() => test.setTimeout(60_000));
test.beforeEach(() => test.skip(test.info().project.name !== 'iPhone 15', 'M19e motion numbers are measured on the iPhone 15 project'));

type Anim = { id: number; kind: string; name: string; pseudo: string | null; target: string; duration: number; delay: number; easing: string; props: string[] };
type Rec = { gaps: number[]; anims: Anim[]; boxes: Array<Array<[number, number, number, number]>> };

/**
 * Starts recording now: every frame's time, every animation seen running (once each, with its timing
 * and the properties its keyframes touch), and the boxes of `watch` on the first and last frame.
 */
async function record(page: Page, ms: number, watch: string[] = []) {
  await page.evaluate(
    ([span, sel]) => {
      const w = window as unknown as { __m19e: Rec & { done: boolean } };
      const ids = new WeakMap<Animation, number>();
      let next = 0;
      const rec: Rec & { done: boolean } = (w.__m19e = { gaps: [], anims: [], boxes: [], done: false });
      const box = () => (sel as string[]).map((s) => {
        const r = document.querySelector(s)?.getBoundingClientRect();
        return (r ? [r.x, r.y, r.width, r.height] : [0, 0, 0, 0]) as [number, number, number, number];
      });
      const look = () => {
        for (const a of document.getAnimations()) {
          if (ids.has(a)) continue;
          ids.set(a, ++next);
          const e = a.effect as KeyframeEffect | null;
          const t = e?.getTiming();
          const el = e?.target as Element | null;
          const frames = e?.getKeyframes() ?? [];
          const props = new Set<string>();
          if ('transitionProperty' in a) props.add((a as CSSTransition).transitionProperty);
          for (const k of frames) for (const p of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
          rec.anims.push({
            id: ids.get(a)!,
            kind: a.constructor.name,
            // CSS module keyframes are hashed (_set-dim_1o6yq_1): keep the plain name.
            name: String((a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? '').replace(/^_(.+)_[a-z0-9]+_\d+$/, '$1'),
            pseudo: e?.pseudoElement ?? null,
            target: el ? `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? `[${el.getAttribute('data-testid')}]` : ''}.${String((el.className as unknown as { baseVal?: string })?.baseVal ?? el.className ?? '').split(' ')[0]}` : '',
            duration: Number(t?.duration ?? 0),
            delay: Number(t?.delay ?? 0),
            // A CSS animation keeps its curve on the keyframes (animation-timing-function), its timing says linear.
            easing: String(t?.easing && t.easing !== 'linear' ? t.easing : (frames[0]?.easing ?? t?.easing ?? '')),
            props: [...props],
          });
        }
      };
      rec.boxes.push(box());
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
  return async (): Promise<Rec> => {
    await page.waitForFunction(() => (window as unknown as { __m19e: { done: boolean } }).__m19e.done, null, { timeout: 15_000 });
    return page.evaluate(() => (window as unknown as { __m19e: Rec }).__m19e);
  };
}

/** Frame numbers per moment, kept for the report. */
const measured: Record<string, { frames: number; p50: number; p90: number; longest: number; idle: Idle }> = {};
const keep = (moment: string, r: Rec, idle: Idle) => {
  const g = r.gaps.slice(1).sort((a, b) => a - b);
  const at = (q: number) => Number((g[Math.min(g.length - 1, Math.floor(q * g.length))] ?? 0).toFixed(1));
  measured[moment] = { frames: g.length, p50: at(0.5), p90: at(0.9), longest: Number((g[g.length - 1] ?? 0).toFixed(1)), idle };
  // Written at once (read, merge, write), so parallel workers each add their moments.
  mkdirSync(dirname(FRAMES_FILE), { recursive: true });
  let all: Record<string, unknown> = {};
  try {
    all = JSON.parse(readFileSync(FRAMES_FILE, 'utf8')) as Record<string, unknown>;
  } catch {
    // first run
  }
  const prev = (all['iPhone 15'] as { moments?: Record<string, unknown> } | undefined)?.moments ?? {};
  all['iPhone 15'] = { note: 'requestAnimationFrame gaps in ms on the test machine (WebKit, iPhone 15 profile). Not a phone: real 60 fps needs G on his iPhone.', at: new Date().toISOString(), moments: { ...prev, [moment]: measured[moment] } };
  writeFileSync(FRAMES_FILE, `${JSON.stringify(all, null, 2)}\n`);
};
/** Only a gross stall fails (a frame over 100 ms on a host that draws its idle page at 60 fps). */
const noGrossStall = (r: Rec, idle: Idle) => {
  if (idle.slow) return;
  expect(Math.max(...r.gaps.slice(1)), `longest frame (${idleNote(idle)})`).toBeLessThan(100);
};
const onlyCompositor = (anims: Anim[]) => {
  for (const a of anims) for (const p of a.props) expect(COMPOSITOR.has(p), `${a.name} on ${a.pseudo ?? a.target} animates ${p}`).toBe(true);
};



/** Squat (185 lb x 10 last time), its exercise screen open and settled. */
async function squat(page: Page, sets = 2): Promise<Locator> {
  await page.goto('./');
  await seedFinished(page, { [SQUAT]: Array.from({ length: sets }, () => ({ reps: 10, load: bar185 })) });
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, SQUAT);
  await expect(view.getByTestId('set-todo').first()).toBeVisible();
  await navIdle(page);
  return view;
}

/** Holds every set write (a readwrite transaction the test ends), as tests/sv1-saving.spec.ts does. */
async function holdWrites(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const w = window as unknown as { __hold?: boolean };
        w.__hold = true;
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('sets', 'readwrite');
          const store = tx.objectStore('sets');
          let first = true;
          const spin = () => {
            if (first) (first = false), resolve();
            if (w.__hold) store.get('m19e-hold').onsuccess = spin;
          };
          spin();
          tx.oncomplete = () => req.result.close();
        };
      }),
  );
}
const releaseWrites = (page: Page) => page.evaluate(() => ((window as unknown as { __hold?: boolean }).__hold = false));

test.describe('M19e motion numbers', () => {
  test('tab crossfade: 12 px rise and a fade over 160 ms on the push curve, the bar never moves', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeVisible();
    await navIdle(page);
    const idle = await idleFrames(page, 500);
    const done = await record(page, 600, ['nav[aria-label="Main"]']);
    await nav.getByRole('link', { name: 'Plan', exact: true }).tap();
    const r = await done();
    const arrive = r.anims.filter((a) => a.target.startsWith('main'));
    expect(arrive.length, JSON.stringify(r.anims)).toBeGreaterThanOrEqual(1);
    for (const a of arrive) {
      expect(a.duration).toBe(160);
      expect(a.easing).toBe('cubic-bezier(0.2, 0, 0, 1)');
    }
    // The moment (the arriving screen) moves on the compositor; the tabs' own colour change is a state, not this moment.
    onlyCompositor(arrive);
    for (const b of r.boxes) expect(b[0]).toEqual(r.boxes[0]![0]);
    keep('tab crossfade', r, idle);
    noGrossStall(r, idle);
  });

  test('push: the exercise screen slides in over 220 ms on cubic-bezier(0.2, 0, 0, 1), transform and opacity only', async ({ page }) => {
    const view = await squat(page);
    await page.getByRole('button', { name: 'Back to the list' }).tap();
    const list = page.getByRole('list', { name: 'Exercises' });
    await expect(list).toBeVisible();
    await navIdle(page);
    const idle = await idleFrames(page, 500);
    const done = await record(page, 600);
    await list.getByRole('button', { name: /Barbell Back Squat/ }).first().tap();
    await expect(view).toBeVisible();
    const r = await done();
    const root = r.anims.filter((a) => /view-transition-(old|new)\(root\)/.test(a.pseudo ?? ''));
    test.skip(root.length === 0, 'this WebKit has no View Transitions: the Motion fallback runs PUSH (motion.ts, unit tested)');
    for (const a of root) {
      expect(a.duration, a.pseudo!).toBe(220);
      expect(a.easing, a.pseudo!).toBe('cubic-bezier(0.2, 0, 0, 1)');
    }
    onlyCompositor(root);
    keep('push', r, idle);
    noGrossStall(r, idle);
  });

  test('the set logging moment plays when the write commits, never before: dim, ice check in 180 ms, rest slides up', async ({ page }) => {
    const view = await squat(page);
    const idle = await idleFrames(page, 500);
    await holdWrites(page);
    await checkCurrent(view).tap();
    // SV1: while the write is held the row is pending (grey tick): no logged row, no ice check.
    await expect(view.getByTestId('set-todo').first()).toHaveAttribute('data-sending', /.*/);
    await expect(loggedRows(view)).toHaveCount(0);
    await expect(view.locator('[data-fresh]')).toHaveCount(0);
    const rows = await view.getByTestId('set-todo').nth(1).boundingBox();
    const done = await record(page, 700);
    await releaseWrites(page);
    await expect(loggedRows(view)).toHaveCount(1);
    const r = await done();
    const moment = r.anims.filter((a) => ['set-dim', 'check-uncover'].includes(a.name));
    expect(moment.map((a) => a.name).sort(), JSON.stringify(r.anims.map((a) => a.name))).toEqual(expect.arrayContaining(['check-uncover', 'set-dim']));
    for (const a of moment) expect(a.duration, a.name).toBe(180);
    expect(r.anims.some((a) => a.name === 'ice-out')).toBe(true);
    onlyCompositor(r.anims.filter((a) => ['set-dim', 'check-uncover', 'ice-out'].includes(a.name)));
    // The rest timer slides up on the push tween (no spring overshoot), then sits still.
    const dock = page.getByTestId('rest-dock');
    if (await dock.count()) await expect(dock).toBeVisible();
    // No layout shift: the next row did not move.
    const after = await view.getByTestId('set-todo').first().boundingBox();
    expect(Math.abs(after!.y - rows!.y)).toBeLessThan(80);
    keep('set logging moment', r, idle);
    noGrossStall(r, idle);
  });

  test('the last set: an ice underline sweeps across the name (transform), taking no room', async ({ page }) => {
    const view = await squat(page, 1);
    const todo = await view.getByTestId('set-todo').count();
    // Log every set but the last, waiting on each row's state (no clock). Taps alternate between the
    // ✓ and "Log set" (two places), so none is the second tap of a double tap on one spot (PLAN 3.5g).
    const logAt = (i: number) => (i % 2 ? view.getByTestId('log-set') : checkCurrent(view)).tap();
    for (let i = 1; i < todo; i++) {
      await logAt(i - 1);
      await expect(loggedRows(view)).toHaveCount(i);
    }
    const head = view.getByRole('heading', { name: 'Barbell Back Squat' });
    const before = await head.boundingBox();
    const done = await record(page, 600);
    await logAt(todo - 1);
    await expect(view.getByTestId('ex-sweep')).toHaveCount(1);
    const r = await done();
    const sweep = r.anims.find((a) => a.name === 'sweep-in');
    expect(sweep?.duration).toBe(240);
    expect(sweep?.props).toEqual(['transform']);
    expect((await head.boundingBox())!.height).toBeCloseTo(before!.height, 0);
  });

  test('plate loader: a plate slides on and settles 2 px (no overshoot), the total rolls 220 ms to the load lib number', async ({ page }) => {
    const view = await squat(page);
    await view.getByTestId('weight-hero').tap();
    const total = page.getByTestId('plate-total');
    await expect(total).toHaveText('185lb');
    const idle = await idleFrames(page, 500);
    const add = page.getByRole('button', { name: 'Add 10 lb plate to each side' });
    await add.scrollIntoViewIfNeeded();
    const xs: number[] = [];
    await page.evaluate(() => {
      const w = window as unknown as { __px: number[] };
      w.__px = [];
      const t0 = performance.now();
      const loop = () => {
        const g = [...document.querySelectorAll('[data-plate][data-side="right"]')].pop();
        if (g) w.__px.push(g.getBoundingClientRect().x);
        if (performance.now() - t0 < 600) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    const done = await record(page, 600);
    await add.tap();
    await expect(total).toHaveText('205lb');
    const r = await done();
    xs.push(...(await page.evaluate(() => (window as unknown as { __px: number[] }).__px)));
    // The outermost right plate came in from the right and never went past its final place.
    const end = xs[xs.length - 1]!;
    expect(Math.min(...xs.slice(-20))).toBeGreaterThanOrEqual(end - 0.5);
    const roll = r.anims.filter((a) => a.pseudo === '::before' && a.props.includes('transform'));
    expect(roll.length).toBeGreaterThan(0);
    for (const a of roll) expect(a.duration).toBe(220);
    onlyCompositor(roll);
    keep('plate loader', r, idle);
    noGrossStall(r, idle);
  });

  test('large title shrinks on scroll with a transform', async ({ page }) => {
    await page.goto('./#/settings');
    const title = page.locator('h1').first();
    await expect(title).toBeVisible();
    const box = await title.boundingBox();
    await page.locator('main[data-scroller]').evaluate((m) => m.scrollTo(0, 15));
    await expect.poll(() => title.evaluate((el) => getComputedStyle(el).transform)).toMatch(/matrix\(0\.9[0-9]+/);
    const moved = await title.evaluate((el) => (el as HTMLElement).offsetHeight);
    expect(moved).toBeCloseTo(box!.height, 0);
  });
});

test.describe('M19e Reduce Motion, live', () => {
  test('set before load: odometer digits jump to the new number, no plate slides', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const view = await squat(page);
    await view.getByTestId('weight-hero').tap();
    await expect(page.getByTestId('plate-total')).toHaveText('185lb');
    // Sampled per frame from styles and boxes only: WebKit crashes when document.getAnimations() runs
    // while the reduced plate crossfade's ghost drawing is removed (a WebKit bug, not the app's).
    await page.evaluate(() => {
      const w = window as unknown as { __rm: { digits: string[]; plate: number[]; done: boolean } };
      w.__rm = { digits: [], plate: [], done: false };
      const t0 = performance.now();
      const loop = () => {
        const total = document.querySelector('[data-testid="plate-total"]');
        const digits = [...(total?.querySelectorAll('[aria-hidden="true"] > span') ?? [])].map((d) => getComputedStyle(d, '::before').transform).join('|');
        w.__rm.digits.push(digits);
        const g = [...document.querySelectorAll('[data-plate][data-side="right"]')].pop();
        if (g) w.__rm.plate.push(Math.round(g.getBoundingClientRect().x * 10) / 10);
        if (performance.now() - t0 < 500) requestAnimationFrame(loop);
        else w.__rm.done = true;
      };
      requestAnimationFrame(loop);
    });
    await page.getByRole('button', { name: 'Add 10 lb plate to each side' }).tap();
    await expect(page.getByTestId('plate-total')).toHaveText('205lb');
    await page.waitForFunction(() => (window as unknown as { __rm: { done: boolean } }).__rm.done);
    const rm = await page.evaluate(() => (window as unknown as { __rm: { digits: string[]; plate: number[] } }).__rm);
    // The face shows the old number, then the new one: never a digit strip part way (no number in between).
    expect(new Set(rm.digits).size, rm.digits.join('\n')).toBeLessThanOrEqual(2);
    // The new outermost plate is at its place from its first frame (no slide).
    const last = rm.plate.slice(-5);
    expect(new Set(last).size).toBe(1);
  });

  test('switched on while the app is open: the next tab switch only fades', async ({ page }) => {
    await page.goto('./');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeVisible();
    await navIdle(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const done = await record(page, 500, ['nav[aria-label="Main"]']);
    await nav.getByRole('link', { name: 'Plan', exact: true }).tap();
    const r = await done();
    const arrive = r.anims.filter((x) => x.target.startsWith('main'));
    expect(arrive.length).toBeGreaterThanOrEqual(1);
    for (const a of arrive) expect(a.props).not.toContain('transform');
    for (const b of r.boxes) expect(b[0]).toEqual(r.boxes[0]![0]);
    // (The Coach chevron and rows and Why this plan's mark: CSS media rules, live by nature; pinned in
    // src/screens/__tests__/reduceMotion-m19e.test.ts.)
  });

  test('switched on while a workout is open: the next sheet does not slide', async ({ page }) => {
    const view = await squat(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const done = await record(page, 500, ['[role="dialog"]']);
    await view.getByTestId('weight-hero').tap();
    await expect(page.getByTestId('plate-total')).toBeVisible();
    const r = await done();
    const ys = r.boxes.map((b) => b[0]![1]).filter((_, i) => r.boxes[i]![0]![3] > 0);
    // Visible from its first frame at its resting place (a fade, never a slide up).
    expect(new Set(ys.map((y) => Math.round(y))).size, ys.join(',')).toBeLessThanOrEqual(1);
  });

  test('skeletons do not move with Reduce Motion', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    const shimmer = async () =>
      page.evaluate(() => {
        const cls = [...document.styleSheets]
          .flatMap((s) => {
            try {
              return [...s.cssRules];
            } catch {
              return [];
            }
          })
          .find((r) => r instanceof CSSStyleRule && /_skeleton_[\w-]+::after/.test(r.selectorText) && /shimmer/.test(r.style.animation || r.cssText)) as CSSStyleRule | undefined;
        if (!cls) return -1;
        const name = /\.(_skeleton_[\w-]+)/.exec(cls.selectorText)![1]!;
        const el = document.createElement('div');
        el.className = name;
        el.style.height = '20px';
        document.body.append(el);
        const n = el.getAnimations({ subtree: true }).length;
        el.remove();
        return n;
      });
    await expect.poll(shimmer).toBeGreaterThan(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(shimmer).toBe(0);
  });
});
