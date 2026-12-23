import { expect, test } from './fixtures';
import { mapLit, meterMinutes, openBuilder, pickMinutes } from './helpers/builder';
import { pastIntake } from './helpers/quick';
import { watchErrors } from './workout-helpers';

// Weekly minors 4 (Codex bug hunt Dec 23 item 4): the Quick builder's coverage map has a name
// VoiceOver reads, saying what the drawing shows (the muscles lit, primary and secondary), and it
// follows Add and Undo. The drawing itself is unchanged and stays hidden from VoiceOver.

test('the coverage map says which muscles are covered, after Add and Undo', async ({ page }) => {
  const errors = watchErrors(page);
  await pastIntake(page);
  await openBuilder(page, 30);
  await pickMinutes(page, 30);
  const map = page.getByTestId('builder-map');
  await expect(map).not.toHaveAttribute('role', 'img');
  await page.getByTestId('builder-add').tap();
  await expect.poll(() => meterMinutes(page)).toBeGreaterThan(0);
  expect(await mapLit(page)).not.toBe('');
  await expect(map).toHaveAttribute('role', 'img');
  await expect(page.getByRole('img', { name: /^Muscles covered\./ })).toHaveCount(1);
  await expect(map).toHaveAccessibleName(/^Muscles covered\. Primary: \S.*/);
  // The drawing is the same shared mini map, still hidden from VoiceOver (the name speaks for it).
  await expect(map.getByTestId('mini-map')).toHaveAttribute('aria-hidden', 'true');
  await page.getByTestId('builder-undo').tap();
  await expect.poll(() => meterMinutes(page)).toBe(0);
  await expect(map).not.toHaveAttribute('role', 'img');
  await expect(map).toHaveAccessibleName('');
  expect(errors).toEqual([]);
});
