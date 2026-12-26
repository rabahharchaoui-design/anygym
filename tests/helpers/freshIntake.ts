// A brand new person's questions, answered on screen (golden 1 and 11): build muscle, pounds, 3 years in,
// 5 flexible days of 60 minutes in a full gym. The offered plan is the Classic 5 Day Split; "Looks good"
// takes it and lands on Today. The spec sets test.use({ intake: 'fresh' }).
import { expect, type Locator, type Page } from '../fixtures';

export async function classicPlanIntake(page: Page): Promise<void> {
  const tap = (control: Locator) => control.tap();
  const step = (name: string) => expect(page.getByTestId('intake')).toHaveAttribute('data-step', name);
  const pick = (screen: string, value: string) => tap(page.getByTestId(`q-${screen}-${value}`));
  const next = () => tap(page.getByTestId('intake-cta').locator('button[data-variant="primary"]'));
  const skip = () => tap(page.getByTestId('skip'));

  await page.goto('./');
  await step('goal');
  await pick('goal', 'muscle');
  await next();
  await step('units');
  await tap(page.getByTestId('units-weight').getByRole('radio', { name: 'lb', exact: true }));
  await next();
  await step('focus');
  await pick('focus', 'balance');
  await next();
  await step('experience');
  await pick('experience', '3y');
  await step('days');
  await pick('days', '5');
  await step('weekdays');
  await pick('schedule', 'flexible');
  await next();
  await step('minutes');
  await pick('minutes', '60');
  await step('place');
  await pick('place', 'full');
  await step('equipment');
  await next();
  await step('style');
  await pick('style', 'mix');
  await step('cardio');
  await pick('cardio', 'little');
  await next();
  await step('easyOn');
  await skip();
  await step('exercises');
  await skip();
  await step('about');
  await skip();
  await step('reveal');
  await expect(page.getByTestId('reveal-card')).toContainText('Classic 5 Day Split');
  await tap(page.getByTestId('reveal-cta').getByRole('button', { name: 'Looks good', exact: true }));
}
