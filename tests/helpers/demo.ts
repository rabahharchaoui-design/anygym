import { expect, type Locator, type Page } from '@playwright/test';

/** Short phones (the 320 x 568 floor): some layout rules differ there. */
export const isShort = (page: Page) => page.viewportSize()!.height <= 600;

/**
 * PLAN M17 (board 02 and 03): the exercise screen has no photo band. The demo lives in exercise
 * info, opened from the name; its Start and End frames side by side are the exercise's pictures.
 */
export async function openInfo(page: Page, name: string): Promise<Locator> {
  const info = page.getByTestId('exercise-info');
  if (!(await info.isVisible())) await page.getByRole('button', { name: `How to do ${name}` }).tap();
  await expect(info).toBeVisible();
  return info;
}

/** The exercise's own pictures: exercise info's Start and End frames (opens exercise info). */
export async function demoPicture(page: Page, name: string): Promise<Locator> {
  const info = await openInfo(page, name);
  return info.getByTestId('info-frames');
}

/** Opens the full screen demo the way a person can: the name, then a tap on a frame (two taps). */
export async function openDemoViewer(page: Page, name: string): Promise<Locator> {
  const info = await openInfo(page, name);
  await info.getByRole('button', { name: `Show ${name} full screen` }).first().tap();
  const viewer = page.getByTestId('demo-viewer');
  await expect(viewer).toBeVisible();
  return viewer;
}

/** Back to the workout from exercise info, when it is open (a no-op elsewhere). */
export async function closeFormSheet(page: Page): Promise<void> {
  const info = page.getByTestId('exercise-info');
  if (!(await info.isVisible())) return;
  await info.getByRole('button', { name: 'Back to workout' }).tap();
  await expect(info).toHaveCount(0);
}
