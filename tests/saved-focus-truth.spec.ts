import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { dbAll, dbPut, usePlan, watchErrors } from './workout-helpers';

// A plan saved when Split Squats counted as a hamstring move (its real build, see
// src/data/__tests__/savedFocusTruth.test.ts): Today, Plans and the plan viewer say no hamstring extras.
const OLD = JSON.parse(readFileSync('src/lib/__tests__/fixtures/old-hamstring-plan.json', 'utf8')) as { id: string; name: string };

test('an old plan with hamstring extras on Split Squats says none of them on Today, Plans and the plan viewer', async ({ page }) => {
  const errors = watchErrors(page);
  await usePlan(page);
  const [state] = await dbAll<Record<string, unknown>>(page, 'planState');
  await dbPut(page, { plans: [{ id: OLD.id, name: OLD.name, source: 'generated', createdAt: Date.now() - 86_400_000, definition: OLD }], planState: [{ ...state, planId: OLD.id }] });
  await page.goto('./#/');
  await page.reload();
  await expect(page.getByTestId('day-card-title')).toContainText('Full body A');
  await expect(page.locator('body')).not.toContainText(/hamstring/i);
  await page.getByTestId('tab-plan').tap();
  const row = page.getByTestId(`plan-${OLD.id}`);
  await expect(row).toContainText('Your plan');
  await expect(row).not.toContainText(/hamstring/i);
  await row.tap();
  await expect(page.getByText('Split Squats').first()).toBeVisible();
  await expect(page.locator('[data-testid^="plan-day-why-"]')).toHaveCount(0);
  expect((await dbAll<{ id: string; definition: unknown }>(page, 'plans')).find((p) => p.id === OLD.id)!.definition).toEqual(OLD);
  expect(errors).toEqual([]);
});
