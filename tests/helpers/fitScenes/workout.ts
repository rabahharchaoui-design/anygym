// PLAN FIT2: the workout (day list, the exercise screen's first view), every sheet of it, and the finish
// screen (FIT1's, recorded only).
import { expect, type Page } from '../../fixtures';
import { finishPlanDay } from '../finishPlanDay';
import { bar185, exerciseView, pickExercises, seedFinished, usePlan } from '../../workout-helpers';
import { closeSheet } from './today';
import type { Step } from './types';

const SQUAT = 'barbell-back-squat';
const dialog = (page: Page) => page.getByRole('dialog');

/** A plan day started from Today, with a squat logged two days ago (Last time and targets exist). */
async function openDay(page: Page) {
  await page.goto('./');
  await seedFinished(page, { [SQUAT]: [{ reps: 8, load: bar185 }, { reps: 8, load: bar185 }, { reps: 8, load: bar185 }] });
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
}

export async function workout(page: Page, step: Step) {
  await openDay(page);
  await step(page, 'Workout day list', 'MAY SCROLL', 'the day\'s exercises (a list that grows with the plan); Start next is pinned', { primary: page.getByTestId('start-next') });
  await page.getByTestId('time-estimate').tap();
  await expect(dialog(page)).toBeVisible();
  await step(page, 'Time budget sheet (workout)', 'MUST FIT', 'one decision: how much time today');
  await closeSheet(page);
  await page.getByTestId(`row-${SQUAT}`).tap();
  const view = exerciseView(page, SQUAT);
  await expect(view.getByTestId('check-current')).toBeEnabled();
  await step(page, 'Exercise screen (first view)', 'MAY SCROLL', 'the logger: name, weight, the current set and Log set on the first screen; the set rows grow with the plan and How to sits below (the owner: fine to scroll)', { primary: page.getByTestId('log-set') });
  await view.getByTestId('weight-cell').first().tap();
  const weight = page.getByRole('dialog', { name: 'Pick the weight' });
  await expect(weight).toBeVisible();
  await step(page, 'Weight picker sheet', 'MUST FIT', 'one decision: the weight', { primary: weight.getByRole('button', { name: 'Done' }) });
  await weight.getByRole('button', { name: 'Done' }).tap();
  await expect(weight).toHaveCount(0);
  await view.getByTestId('check-current').tap();
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await step(page, 'Exercise screen (resting)', 'MAY SCROLL', 'the logger with the rest clock: the next set and Log set on the first screen; set rows and How to below', { primary: page.getByTestId('log-set') });
  const edit = page.getByRole('button', { name: /^Set 1.*\. Edit$/ }).first();
  if (await edit.isVisible().catch(() => false)) {
    await edit.tap();
    const sheet = page.getByRole('dialog', { name: 'Edit set' });
    await expect(sheet).toBeVisible();
    await step(page, 'Edit set sheet', 'MUST FIT', 'a short form: one set\'s weight, reps and type', { primary: sheet.getByRole('button', { name: /^(Save|Done)$/ }) });
    await closeSheet(page);
  }
  await page.getByRole('button', { name: /Change set type/ }).first().tap();
  await expect(dialog(page)).toBeVisible();
  await step(page, 'Set type sheet', 'MUST FIT', 'one decision: the set type');
  await closeSheet(page);
  await page.getByRole('button', { name: `More for Barbell Back Squat` }).tap();
  await expect(dialog(page)).toBeVisible();
  await step(page, 'Exercise menu', 'MUST FIT', 'one decision: what to do with this exercise');
  await page.getByTestId('rest-row').tap();
  await expect(page.getByTestId('rest-sub')).toBeVisible();
  await step(page, 'Rest after each set (menu page)', 'MUST FIT', 'one setting: the rest after each set');
  await closeSheet(page);
  await page.getByRole('button', { name: `More for Barbell Back Squat` }).tap();
  await page.getByRole('button', { name: /^How do you load this\?|^Loaded with/ }).tap();
  await expect(page.getByRole('dialog', { name: 'How do you load this?' })).toBeVisible();
  await step(page, 'How do you load this? sheet', 'MUST FIT', 'one decision: how the lift is loaded');
  await closeSheet(page);
  await page.getByRole('button', { name: `More for Barbell Back Squat` }).tap();
  await page.getByTestId('replace-row').tap();
  await expect(page.getByTestId('swap-sheet')).toBeVisible();
  await step(page, 'Swap sheet', 'MUST FIT', 'one decision: the replacement (one card at a time)', { primary: page.getByTestId('swap-use') });
  await closeSheet(page);
}

export async function workoutSheets(page: Page, step: Step) {
  // Quick workout from Today opens the picker; finishing it with nothing logged asks to discard.
  await page.goto('./');
  await page.getByRole('button', { name: /Quick workout/ }).tap();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(picker).toBeVisible();
  await step(page, 'Add exercise picker', 'MAY SCROLL', 'the whole exercise catalog to search: a long list');
  await pickExercises(page, [['back squat', 'Barbell Back Squat']]);
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByTestId('finish-ask')).toBeVisible();
  await step(page, 'Discard workout? sheet', 'MUST FIT', 'a confirmation', { primary: page.getByTestId('finish-ask').getByRole('button', { name: 'Discard', exact: true }) });
  await page.getByTestId('finish-ask').getByRole('button', { name: 'Discard', exact: true }).tap();
  await expect(page).toHaveURL(/#\/$/);
  // A plan day with one set logged: Finish with lifts left asks "Finish anyway?".
  await openDay(page);
  // Log one set, then Finish with lifts left: the other confirmation.
  await page.getByTestId(`row-${SQUAT}`).tap();
  const view = exerciseView(page, SQUAT);
  await view.getByTestId('check-current').tap();
  await expect(page.getByTestId('rest-timer')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByTestId('finish-ask')).toBeVisible();
  const kind2 = await page.getByTestId('finish-ask').getAttribute('data-ask');
  expect(kind2).toBe('left');
  await step(page, 'Finish anyway? sheet', 'MUST FIT', 'a confirmation', { primary: page.getByTestId('finish-ask').getByRole('button', { name: 'Finish anyway', exact: true }) });
  await closeSheet(page);
}

export async function finish(page: Page, step: Step) {
  await finishPlanDay(page, true);
  await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end', { timeout: 15_000 });
  await step(page, 'Finish (FIT1, a rich plan day)', 'MUST FIT', 'the finish summary: a glance (FIT1 owns it; recorded only)', { primary: page.getByRole('button', { name: 'Done', exact: true }), scope: '[data-testid="finish-screen"]' });
}
