// Replace opened again (PLAN 3.4, SPEC 0.1, 20.3): it starts from what is saved now. Nothing of the last
// open is ever drawn first, not even for a moment: a hidden move, its place in the list, "Always use this".
import { expect, test, type Page } from './fixtures';
import { PROFILE } from './helpers/quick';
import { watchDrawn } from './helpers/seen';
import { dbPut, usePlan, watchErrors } from './workout-helpers';

const SQUAT = 'Barbell Back Squat';
const HIDDEN = 'swap-choice-Smith_Machine_Squat';
/** Everything the sheet can show in place of the choices, and the choices. */
const DRAWN = ['[data-skeleton]', '[data-testid="swap-deck"]', '[data-testid="swap-empty"]', '[data-testid^="swap-choice-"]', '[role="switch"]'].map((s) => `[data-testid="swap-sheet"] ${s}`).join(', ');

const openReplace = async (page: Page, name: string) => {
  await page.getByRole('button', { name: `More for ${name}` }).tap();
  await page.getByTestId('replace-row').tap();
  const sheet = page.getByRole('dialog', { name: `Replace ${name}` });
  // Settled and read: the switch comes with the choices. (A deck's demo never stops moving.)
  await expect(sheet).toHaveAttribute('data-state', 'open');
  await expect(sheet.getByRole('switch', { name: 'Always use this' })).toBeVisible();
  return sheet;
};

/** The squat's Replace, left on its list with "Always use this" on, and closed. */
const leaveOnList = async (page: Page) => {
  await usePlan(page);
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await page.getByTestId('row-barbell-back-squat').tap();
  const sheet = await openReplace(page, SQUAT);
  await sheet.getByTestId('swap-all').tap();
  await expect(sheet.getByTestId(HIDDEN)).toBeVisible();
  await sheet.getByText('Always use this', { exact: true }).tap();
  await expect(sheet.getByRole('switch', { name: 'Always use this' })).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
};

test('a move hidden since the last open is never drawn when Replace opens again @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await leaveOnList(page);
  // Hidden meanwhile by another open copy of the app (one saved profile).
  await dbPut(page, { profile: [{ ...PROFILE, dislikes: { never: ['Smith_Machine_Squat'] } }] });
  const drawn = await watchDrawn(page, DRAWN);
  const sheet = await openReplace(page, SQUAT);
  await expect(sheet.getByTestId('swap-deck')).toBeVisible();
  const log = await drawn();
  expect(log.map((d) => d.what)).not.toContain(HIDDEN);
  expect(log[0]!.what, 'loading is drawn before any choice').toBe('skeleton');
  expect(log.filter((d) => d.what === 'switch' && d.on), 'Always use this starts off').toEqual([]);
  expect(errors).toEqual([]);
});

test('Replace for another exercise starts loading, never on the last one\'s list @matrix', async ({ page }) => {
  const errors = watchErrors(page);
  await leaveOnList(page);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await page.getByTestId('row-machine-lying-leg-curl').tap();
  const drawn = await watchDrawn(page, DRAWN);
  const sheet = await openReplace(page, 'Machine Lying Leg Curl');
  await expect(sheet.getByRole('switch', { name: 'Always use this' })).not.toBeChecked();
  const log = await drawn();
  expect(log[0]!.what, 'loading is drawn before any choice').toBe('skeleton');
  expect(log.filter((d) => d.what === 'switch' && d.on), 'Always use this starts off').toEqual([]);
  expect(errors).toEqual([]);
});
