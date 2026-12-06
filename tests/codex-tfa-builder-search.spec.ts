import { test, expect } from './fixtures';
import { openBuilder, pickMinutes, topId } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { dbAll } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// audit-audit-commits-20261205-1.md finding 1; SPEC 20.3: Add puts the move in the workout and search stays available.
test('search preserves the builder exercise and selected duration when another exercise is added @matrix', async ({ page }) => {
  test.fail();
  await pastIntake(page);
  await openBuilder(page, 30);
  await pickMinutes(page, 45);
  const kept = await topId(page);
  expect(kept).toBeTruthy();
  await page.getByTestId('builder-add').tap();
  await expect(page.getByTestId('builder-meta')).toContainText('1 exercise');
  await page.getByTestId('builder-search').tap();
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(picker).toBeVisible();
  const other = kept === 'dumbbell-bench-press'
    ? { query: 'barbell back squat', name: 'Barbell Back Squat', id: 'barbell-back-squat' }
    : { query: 'dumbbell bench press', name: 'Dumbbell Bench Press', id: 'dumbbell-bench-press' };
  await picker.getByRole('searchbox', { name: 'Search exercises' }).fill(other.query);
  await picker.getByRole('button', { name: other.name, exact: true }).tap();
  await picker.getByRole('button', { name: 'Add 1' }).tap();
  await expect.poll(async () => {
    const sessions = await dbAll<{ endedAt?: number; exerciseIds?: string[] }>(page, 'sessions');
    return sessions.find((s) => s.endedAt === undefined)?.exerciseIds ?? [];
  }).toContain(other.id);
  const sessions = await dbAll<{ endedAt?: number; exerciseIds?: string[]; timeBudgetMin?: number }>(page, 'sessions');
  const session = sessions.find((s) => s.endedAt === undefined)!;
  expect(session.exerciseIds).toContain(kept);
  expect(session.timeBudgetMin).toBe(45);
});
