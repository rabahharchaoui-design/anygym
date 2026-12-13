import { expect, type Locator, type Page } from '../fixtures';

/**
 * PLAN G1b: + New gym never pre-fills the dumbbell rack, so a spec that adds a gym with dumbbells on
 * types one (lightest, heaviest, goes up by, in the gym's unit) before Add. `scope`: the form or sheet.
 */
export async function typeRack(page: Page, rack: { min: string; max: string; step: string } = { min: '5', max: '50', step: '5' }, scope?: Locator): Promise<void> {
  const root = scope ?? page.getByTestId('new-gym');
  const range = root.getByTestId('dumbbell-range');
  await expect(range).toBeVisible();
  await range.getByTestId('range-min').fill(rack.min);
  await range.getByTestId('range-max').fill(rack.max);
  await range.getByTestId('range-step').fill(rack.step);
}

/** PLAN G1b: "No dumbbells" beside the heaviest (dumbbells off, nothing to type). */
export async function pickNoDumbbells(page: Page, scope?: Locator): Promise<void> {
  const root = scope ?? page.getByTestId('new-gym');
  await root.getByTestId('range-none').tap();
  await expect(root.getByTestId('range-none-done')).toBeVisible();
}
