// PLAN FIT2 (G, Dec 17, FIT-ALL): every MUST FIT screen (a glance or one decision: summaries,
// confirmations, onboarding steps, short forms, sheets) fits on iPhone SE, iPhone 15 and iPhone 17 Pro
// Max: nothing to scroll in its scroll container, its primary button fully shown above any pinned bar,
// nothing under a bar; at the largest text it may scroll, but nothing sits under a bar. The screens
// are walked by the same scenes as the audit (tests/helpers/fitScenes/), measured by helpers/fit.ts.
// MAY SCROLL screens (lists, references) are only checked for their primary button on the first screen.
// Screens that cannot fit without cutting content wait for G (reports/fit-audit.md, "For G"): for them
// the first screen rule holds (the primary shown, nothing under a bar), the scroll is not asserted.
import { expect, test, type Page } from './fixtures';
import { fits, largestTextFor, measureFit, onlyFitPhones, type Kind } from './helpers/fit';
import * as S from './helpers/fitScenes';
import type { Step } from './helpers/fitScenes';

test.setTimeout(150_000);
test.beforeEach(() => onlyFitPhones());
test.use({ reducedMotion: 'reduce' });

/** Over the screen even after FIT2, listed for G with the numbers and a proposal (no content cut). */
const FOR_G = new Set(['Onboarding: about you', 'Plan reveal', 'New gym sheet', 'New gym sheet (from the switch)', 'Run summary', 'Finish (FIT1, a rich plan day)']);
/**
 * At the largest text the live run's numbers are sized from the screen's height, and the 130% model
 * (every size x1.3) also scales them, which a phone's text size does not: the pace unit then reaches
 * the controls on the 17 Pro Max only. Listed for G; not asserted.
 */
const LARGEST_MODEL_ONLY = new Set(['Live run', 'Run paused', 'End run confirm']);

const check: Step = async (page: Page, screen: string, kind: Kind, _why: string, opts = {}) => {
  const r = await measureFit(page, opts);
  const at = `${test.info().project.name}, ${screen}`;
  if (r.primary) expect(r.primary.shown, `${at}: the primary ${r.primary.label} on the first screen (${r.primary.why ?? ''})`).toBe(true);
  if (kind !== 'MUST FIT') return;
  expect(r.under, `${at}: nothing under a pinned bar`).toEqual([]);
  if (!FOR_G.has(screen)) {
    expect(r.content, `${at}: no scroll (content ${r.content} in ${r.clientHeight}, ${r.scroller})`).toBeLessThanOrEqual(r.clientHeight + 1);
    expect(fits(r)).toBe(true);
  }
  if (LARGEST_MODEL_ONLY.has(screen) && test.info().project.name === 'iPhone 17 Pro Max') return;
  const undo = await largestTextFor(page);
  const big = await measureFit(page, opts);
  await undo();
  expect(big.under, `${at}, largest text: nothing under a pinned bar`).toEqual([]);
};

test.describe('FIT2: every glance or one decision screen fits', () => {
  test.describe('fresh phone', () => {
    test.use({ intake: 'fresh' });
    test('onboarding steps, the focus sheet, the reveal and the tour', async ({ page }) => {
      await S.onboarding(page, check);
    });
  });

  test('Today and its sheets', async ({ page }) => {
    await S.today(page, check);
  });

  test('the workout and its sheets', async ({ page }) => {
    await S.workout(page, check);
  });

  test.describe('confirmations', () => {
    test.use({ finishAsk: 'ask' });
    test('Discard workout? and Finish anyway?', async ({ page }) => {
      await S.workoutSheets(page, check);
    });
  });

  test('Quick: the deck\'s sheets', async ({ page }) => {
    await S.quick(page, check);
  });

  test('Quick: the builder', async ({ page }) => {
    await S.builder(page, check);
  });

  test('the Run tab: start, sheets, countdown, live, pause, end', async ({ page, context }) => {
    await S.run(page, context, check);
  });

  test('History: the empty state (lists only for their first screen)', async ({ page }) => {
    await S.history(page, check);
  });

  test('Today on a rest day', async ({ page }) => {
    await S.restDay(page, check);
  });

  test('the run summary: the first screen (waits for G)', async ({ page }) => {
    await S.runSummary(page, check);
  });

  test('You: the sheets', async ({ page }) => {
    await S.you(page, check);
  });

  test('gyms: detail, new gym, the switch', async ({ page }) => {
    await S.gyms(page, check);
  });

  test('load errors', async ({ page }) => {
    await S.errors(page, check);
  });
});
