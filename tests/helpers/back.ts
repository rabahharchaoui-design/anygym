// Open bug (Dec 11, SPEC 23.1): a "Back to X" button goes back one step in history when X is the
// entry below, so the browser's own Back afterwards lands on the screen before X, never on the screen
// just left. One check for every such button.
import { expect, type Page } from '../fixtures';

/** Taps the Back link named `label`, checks it lands on `parent`, then that browser Back lands on `before`. */
export async function expectBackIsOneStep(page: Page, label: string, parent: RegExp, before: RegExp) {
  await page.getByRole('link', { name: label }).tap();
  await expect(page).toHaveURL(parent);
  await page.goBack();
  await expect(page).toHaveURL(before);
}

/** Today's URL: the app's first entry is opened as ./ (no hash) and a pushed Today is #/; both are the Today route. */
export const TODAY = /\/anygym\/(#\/)?$/;
