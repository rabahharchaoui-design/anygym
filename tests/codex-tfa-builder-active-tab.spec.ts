import { test, expect } from './fixtures';
import { openBuilder, pickMinutes, topId, settled } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { dbAll } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 } });

// audit-audit-commits-20261212-8.md finding 1; SPEC 20.3: Add keeps the exercise and the chosen minutes for the Quick workout.
test('search preserves the builder choices when another tab starts a workout @matrix', async ({ page, context }) => {
  await pastIntake(page);
  await openBuilder(page, 30);
  await pickMinutes(page, 45);
  const kept = await topId(page);
  expect(kept).toBeTruthy();
  await page.getByTestId('builder-add').tap();
  await expect(page.getByTestId('builder-meta')).toContainText('1 exercise');

  const other = await context.newPage();
  await openBuilder(other, 15);
  await pickMinutes(other, 15);
  if (await topId(other) === kept) {
    await other.getByTestId('builder-skip').tap();
    await settled(other);
    await expect.poll(() => topId(other)).not.toBe(kept);
  }
  await other.getByTestId('builder-add').tap();
  await expect(other.getByTestId('builder-meta')).toContainText('1 exercise');
  await other.getByTestId('builder-start').tap();
  await expect(other).toHaveURL(/#\/workout\//);
  const before = (await dbAll<{ id: string; endedAt?: number; exerciseIds?: string[] }>(page, 'sessions')).filter(s => s.endedAt === undefined);
  expect(before).toHaveLength(1);
  expect(before[0]!.exerciseIds ?? []).not.toContain(kept);

  await page.getByTestId('builder-search').tap();
  // Open bug Dec 14 fix (test fixed to SPEC): SPEC says nothing of a dialog. The app keeps one workout at a
  // time (db/quick.ts startBuilt) and, as its other save notices do, says so in one plain line where the
  // builder's errors show; the picks and the minutes stay in the builder.
  await expect.poll(async () => page.url().includes('#/workout/') || await page.getByRole('status').filter({ hasText: 'Another workout is in progress' }).isVisible(),
    { message: 'search either opens the workout or says plainly a workout is in progress' }).toBe(true);
  await expect.poll(async () => {
    const draft = await page.getByTestId('builder-deck').isVisible();
    if (draft) {
      return (await page.getByTestId('builder-meta').textContent())?.includes('1 exercise') &&
        await page.getByTestId('builder-meter').getAttribute('aria-valuemax') === '45';
    }
    const sessions = await dbAll<{ endedAt?: number; exerciseIds?: string[]; timeBudgetMin?: number }>(page, 'sessions');
    return sessions.some(s => s.endedAt === undefined && s.exerciseIds?.includes(kept!) && s.timeBudgetMin === 45);
  }, { message: 'the selected exercise and 45-minute budget remain available after search' }).toBe(true);
});
