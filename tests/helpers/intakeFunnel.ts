import { EQUIPMENT_IDS } from '../../src/db/types';
import { expect, test, type Locator, type Page } from '../fixtures';
import { checkLayout } from './layout';

// PLAN 3.3: the intake funnel (SPEC 14). A brand new phone opens it; anyone with a profile, a
// workout or a plan never sees it again by itself. One question per screen, single choice screens
// move on by themselves, Skip on personal ones, the units preselected from the phone's region,
// the reveal picks an existing plan honestly and Start Day 1 goes straight into the workout.
// Shared by the intake-3.3-*.spec.ts files (split Dec 26 from one 1169 line spec).

const SHOT_PHONES = new Set(['iPhone SE', 'iPhone 17 Pro Max']);
export const shot = async (page: Page, name: string) => {
  const phone = test.info().project.name;
  if (!SHOT_PHONES.has(phone)) return;
  await page.waitForTimeout(500);
  await page.screenshot({ path: `reports/shots/3.3/${name}-${phone.replace(/ /g, '-')}.png` });
};

export const intake = (page: Page) => page.getByTestId('intake');
export const atStep = (page: Page, step: string) => expect(intake(page)).toHaveAttribute('data-step', step);
export const cta = (page: Page) => page.getByTestId('intake-cta').locator('button[data-variant="primary"]');
export const revealPrimary = (page: Page) => page.getByTestId('reveal-cta').locator('button[data-variant="primary"]');
/** The round back button in the header (a focus chip is also called Back). */
export const backButton = (page: Page) => page.locator('header').getByRole('button', { name: 'Back', exact: true });

/** Counts every tap a user makes. */
export class Taps {
  n = 0;
  constructor(private page: Page) {}
  async tap(l: Locator) {
    this.n++;
    await l.tap();
  }
  pick = (screen: string, id: string) => this.tap(this.page.getByTestId(`q-${screen}-${id}`));
  next = () => this.tap(cta(this.page));
  skip = () => this.tap(this.page.getByTestId('skip'));
}

/** iOS text size 130% on everything on screen now (run again after each new screen). */
export async function text130(page: Page) {
  await page.evaluate(() => {
    const root = document.documentElement;
    const els = Array.from(document.querySelectorAll<HTMLElement>('body *')).filter((e) => !e.dataset.t130);
    root.style.fontSize = '100%';
    const a = els.map((e) => parseFloat(getComputedStyle(e).fontSize));
    root.style.fontSize = '130%';
    els.forEach((e, i) => {
      const b = parseFloat(getComputedStyle(e).fontSize);
      if (Math.abs(b - a[i]!) < 0.01) e.style.fontSize = `${b * 1.3}px`;
      e.dataset.t130 = '1';
    });
  });
  await page.waitForTimeout(150);
}

type Walk = { layout?: boolean; text?: boolean; shots?: boolean; skipRest?: boolean };

/**
 * The fastest honest path: one answer where one is needed, Skip on every personal screen,
 * Continue on the preselected screens. Returns the taps it took.
 */
export async function fastPath(page: Page, opts: Walk = {}): Promise<number> {
  const t = new Taps(page);
  const screen = async (step: string, primary?: Locator) => {
    await atStep(page, step);
    if (opts.text) await text130(page);
    if (opts.layout) await checkLayout(page, primary ? { primary } : {});
    if (opts.shots) await shot(page, step);
  };
  await screen('goal');
  await t.pick('goal', 'muscle');
  // PLAN 3.3a: up to 2 goals, so Continue (one tap more than 3.3's auto advance).
  await t.next();
  await screen('units', cta(page));
  await t.next();
  await screen('focus', cta(page));
  // PLAN 3.3a round 2 (B6): focus is optional (was grey until a pick). Since 3.6a a focus area is
  // honoured by building a plan (a curated plan is never a match for it), so the fast path picks
  // Whole body balance: the same one tap, and the curated match stays what this path checks.
  await expect(cta(page)).toBeEnabled();
  await t.pick('focus', 'balance');
  await t.next();
  // 3.5u: win, when and bodyweight are hidden until their features exist (3 screens, 4 taps fewer).
  await screen('experience');
  await t.pick('experience', '3y');
  await screen('days');
  await t.pick('days', '5');
  await screen('weekdays');
  await t.skip();
  await screen('minutes');
  await t.pick('minutes', '60');
  await screen('place');
  await t.pick('place', 'full');
  await screen('equipment', cta(page));
  await t.next();
  await screen('style');
  await t.pick('style', 'mix');
  await screen('cardio');
  await t.pick('cardio', 'little');
  await t.next();
  await screen('easyOn');
  if (!opts.skipRest) await t.skip();
  if (opts.skipRest) {
    await t.tap(page.getByTestId('skip-rest'));
  } else {
    await screen('exercises');
    await t.skip();
    await screen('about');
    await t.skip();
  }
  await screen('reveal', revealPrimary(page));
  return t.n;
}

/** Opens the funnel on one screen with these answers already given (the funnel resumes its draft). */
export const drafted = async (page: Page, step: string, answers: Record<string, unknown>) => {
  await page.goto('./');
  await atStep(page, 'goal');
  await page.evaluate(([st, a]) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: st, answers: a })), [step, answers] as const);
  await page.reload();
  await atStep(page, step);
};
/** Every piece of equipment the app knows: a full gym with nothing missing. */
export const FULL_KIT: string[] = [...EQUIPMENT_IDS];
export const US = { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' };

export const toEquipment = async (page: Page, answers: Record<string, unknown>) => {
  await page.goto('./#/settings');
  await page.evaluate((a) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'equipment', answers: a })), answers);
  await page.goto('./#/welcome');
  await page.reload();
  await atStep(page, 'equipment');
};

// The reveal lists weekday rows from the next chosen weekday on or after today (src/lib/plan/weekdays.ts comingWeekdays), so tests that expect a weekday order pin the clock to a Monday.
export const onAMonday = (page: Page) => page.clock.setFixedTime(new Date(2026, 10, 16, 10, 0, 0));
