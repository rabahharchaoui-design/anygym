// PLAN FIT2: first launch: every intake step, the focus parts sheet, the plan reveal, the first Today
// with the welcome tour. The walk is audit-m11's (the same taps), measured instead of shot.
import { expect, type Page } from '../../fixtures';
import type { Step } from './types';

const STEP = 'an onboarding step: one question, Continue';
const cta = (page: Page) => page.getByTestId('intake-cta').locator('button[data-variant="primary"]');
const at = (page: Page, s: string) => expect(page.getByTestId('intake')).toHaveAttribute('data-step', s);
const pick = (page: Page, screen: string, v: string) => page.getByTestId(`q-${screen}-${v}`).tap();

export async function onboarding(page: Page, step: Step) {
  const q = (name: string, why = STEP) => step(page, `Onboarding: ${name}`, 'MUST FIT', why, { primary: cta(page) });
  await page.goto('./');
  await at(page, 'goal');
  await q('goal');
  await pick(page, 'goal', 'muscle');
  await q('goal (picked)');
  await cta(page).tap();
  await at(page, 'units');
  await q('units');
  await page.getByTestId('units-weight').getByRole('radio', { name: 'lb', exact: true }).tap();
  await cta(page).tap();
  await at(page, 'focus');
  await q('focus');
  await pick(page, 'focus', 'back');
  const parts = page.getByRole('dialog', { name: / focus$/ });
  if (await parts.isVisible({ timeout: 3000 }).catch(() => false)) {
    await step(page, 'Focus parts sheet', 'MUST FIT', 'one decision: which parts of the area', { primary: parts.getByRole('button', { name: 'Done', exact: true }) });
    // Issue 20: Done waits for a part.
    await parts.getByTestId('focus-part-back').tap();
    await parts.getByRole('button', { name: 'Done', exact: true }).tap();
    await expect(parts).not.toBeVisible();
  }
  await q('focus (picked)');
  await cta(page).tap();
  await at(page, 'experience');
  await step(page, 'Onboarding: experience', 'MUST FIT', 'one question: a tap answers it');
  await pick(page, 'experience', '3y');
  await at(page, 'days');
  await step(page, 'Onboarding: days per week', 'MUST FIT', 'one question: a tap answers it');
  await pick(page, 'days', '5');
  await at(page, 'weekdays');
  await q('schedule');
  await pick(page, 'schedule', 'fixed');
  await q('schedule (same days each week)');
  await pick(page, 'schedule', 'flexible');
  await cta(page).tap();
  await at(page, 'minutes');
  await step(page, 'Onboarding: minutes', 'MUST FIT', 'one question: a tap answers it');
  await pick(page, 'minutes', '60');
  await at(page, 'place');
  await step(page, 'Onboarding: place', 'MUST FIT', 'one question: a tap answers it');
  await pick(page, 'place', 'full');
  await at(page, 'equipment');
  await step(page, 'Onboarding: equipment', 'MAY SCROLL', 'the whole equipment checklist (30+ items in groups): a list; Continue is pinned', { primary: cta(page) });
  await cta(page).tap();
  await at(page, 'style');
  await step(page, 'Onboarding: style', 'MUST FIT', 'one question: a tap answers it');
  await pick(page, 'style', 'mix');
  await at(page, 'cardio');
  await q('cardio');
  await pick(page, 'cardio', 'little');
  await cta(page).tap();
  await at(page, 'easyOn');
  await q('easy on');
  await page.getByTestId('skip').tap();
  await at(page, 'exercises');
  await step(page, 'Onboarding: exercises deck', 'MUST FIT', 'one card at a time: like or skip');
  await page.getByTestId('skip').tap();
  await at(page, 'about');
  await q('about you', 'a short form (age, height, weight), Continue');
  await page.getByTestId('skip').tap();
  await at(page, 'reveal');
  const looks = page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good', exact: true });
  // The owner, Dec 20: the reveal may scroll; the plan's summary and Looks good stay on the first screen.
  await step(page, 'Plan reveal', 'MAY SCROLL', 'the owner\'s decision of Dec 20: it may scroll (the curated plans to pick instead are a list under it); the plan\'s name and summary and Looks good on the first screen', { primary: looks, first: [page.getByTestId('reveal-plan-name'), page.getByTestId('reveal-summary').or(page.getByTestId('reveal-reason')).first(), looks] });
  await looks.tap();
  await expect(page).toHaveURL(/#\/$/);
  const tour = page.getByTestId('welcome-tour');
  if (await tour.isVisible({ timeout: 4000 }).catch(() => false)) await step(page, 'Welcome tour on the first Today', 'MUST FIT', 'a short tour over Today: one line and Next', { primary: page.getByTestId('tour-next') });
}
