import { test, expect, type Page } from './fixtures';
import { pastIntake, targetRow, waitForTargets } from './helpers/quick';

test.use({ viewport: { width: 393, height: 852 } });

type Recorded = { target: string; properties: string[]; duration: number };

// Capture WAAPI calls as well as CSS animations/transitions while the tap changes the screen.
async function recordSelection(page: Page): Promise<Recorded[]> {
  await page.evaluate(() => {
    type Entry = { target: string; properties: string[]; duration: number };
    const w = window as unknown as { __q6: Entry[] };
    w.__q6 = [];
    const seen = new WeakSet<Animation>();
    const record = (animation: Animation) => {
      if (seen.has(animation) || !(animation.effect instanceof KeyframeEffect)) return;
      seen.add(animation);
      const effect = animation.effect;
      const el = effect.target as Element | null;
      if (!el) return;
      const target = el.matches('[data-stage="deck"] h1') ? 'deck-title'
        : el.closest('[data-testid="mini-map"]') ? 'target-map'
        : el.getAttribute('data-stage') === 'deck' ? 'deck-screen'
        : el.hasAttribute('data-top') ? 'deck-card' : 'other';
      const frames = effect.getKeyframes();
      const properties = [...new Set(frames.flatMap((k) => Object.keys(k).filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p))))]
        .filter((p) => new Set(frames.map((k) => String((k as Record<string, unknown>)[p]))).size > 1);
      w.__q6.push({ target, properties, duration: Number(effect.getComputedTiming().duration) });
    };
    const original = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const result = original.apply(this, args);
      record(result);
      return result;
    };
    const start = performance.now();
    const sample = () => {
      document.getAnimations().forEach(record);
      if (performance.now() - start < 1000) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  // PLAN Q3a1: the Push target row (the first idea card before it).
  await targetRow(page, 'push').tap();
  await expect(page.locator('[data-stage="deck"] h1')).toBeVisible();
  await page.waitForFunction(() => {
    const deck = document.querySelector('[data-stage="deck"]');
    return deck && deck.getAnimations({ subtree: true }).every((animation) =>
      !Number.isFinite(animation.effect?.getComputedTiming().endTime) || animation.playState === 'finished' || animation.playState === 'idle');
  });
  return page.evaluate(() => (window as unknown as { __q6: Recorded[] }).__q6);
}

async function choose(page: Page) {
  await pastIntake(page);
  await page.goto('./#/quick?min=30');
  // PLAN Q3a1: the target rows (no mini map on a row yet: Q6 decides where the map fills).
  await waitForTargets(page);
  await expect(targetRow(page, 'push').getByTestId('concept-title')).toBeVisible();
  await page.waitForFunction(() => {
    const choose = document.querySelector('[data-stage="choose"]');
    return choose && choose.getAnimations({ subtree: true }).every((animation) =>
      !Number.isFinite(animation.effect?.getComputedTiming().endTime) || animation.playState === 'finished' || animation.playState === 'idle');
  });
}

test('Q6 target type grows into the matching deck title @matrix', async ({ page }) => {
  // PLAN Q6 audit: the exercise card expands, but the tapped target type does not grow into the title.
  // Still pinned after MP1: Q6 grows a copy of the type onto the title and tests/quick-motion-q6.spec.ts
  // requires the real title's box to stay the same on every frame, which a transform on it would break.
  test.fail();
  await choose(page);
  const title = await targetRow(page, 'push').getByTestId('concept-title').innerText();
  const animations = await recordSelection(page);
  // The row says "Push", the deck "Push day".
  await expect(page.locator('[data-stage="deck"] h1')).toContainText(title);
  expect(animations.filter((a) => a.target === 'deck-title' && a.properties.some((p) => ['transform', 'scale', 'translate'].includes(p))), 'the target title grows into the deck title').not.toEqual([]);
});

test('Q6 target muscle map fills when selected @matrix', async ({ page }) => {
  // Fixed in MP1: the lit muscles fill in as the map grows in (quickMoments.ts playFill).
  await choose(page);
  const animations = await recordSelection(page);
  expect(animations.filter((a) => a.target === 'target-map' && a.properties.includes('opacity')), 'the selected target muscle map fills').not.toEqual([]);
});

test('Q6 selection animates only transform and opacity @matrix', async ({ page }) => {
  // Fixed in MP1: the card grows on one transform (nav.ts playExpand); colours change at once.
  await choose(page);
  const animations = await recordSelection(page);
  expect(animations.some((a) => a.target === 'deck-card'), 'selection has a card animation to inspect').toBe(true);
  const disallowed = animations.flatMap((a) => a.properties.filter((p) => !['transform', 'opacity'].includes(p)).map((p) => `${a.target}: ${p}`));
  expect(disallowed, 'only transform and opacity may be animated').toEqual([]);
});

test('Q6 reduced motion uses a 150 ms fade without movement @matrix', async ({ page }) => {
  // Fixed in MP1: the reduced fade is DUR.reduced (150 ms).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await choose(page);
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  const animations = await recordSelection(page);
  const deck = animations.filter((a) => a.target === 'deck-screen');
  expect(deck.length, 'the deck crossfades in').toBeGreaterThan(0);
  expect(animations.flatMap((a) => a.properties.filter((p) => p !== 'opacity')), 'reduced motion does not move').toEqual([]);
  expect(deck.map((a) => a.duration), 'Q6 fade duration in milliseconds').toEqual([150]);
});
