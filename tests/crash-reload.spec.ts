// The crash screen never says a workout is saved when part of it is only in this page's memory, and
// its Reload never drops that part unasked (src/components/CrashScreen.tsx, src/lib/crashReload.ts).
import { allowConsoleErrors, expect, test, type Page } from './fixtures';
import { bar185, checkCurrent, exerciseView, loggedRows, quickWith, seedFinished } from './workout-helpers';
import { largestTextExact } from './helpers/largeText';
import { failSetWrites, storageFullOnSets } from './helpers/storageFull';

const LIFT = 'barbell-incline-bench-press';
const SAVED = 'Your workout is saved. Reload to pick up where you left off.';
const NOT_SAVED = 'Your last change is not saved yet. Try again before you reload.';
const STILL_NOT_SAVED = 'Your last change is still not saved. Try again in a moment.';

async function startLift(page: Page) {
  await page.addInitScript(() => localStorage.setItem('anygym-dev', '1'));
  await page.goto('./');
  await seedFinished(page, { [LIFT]: [{ reps: 10, load: bar185 }] });
  await quickWith(page, [['incline bench', 'Barbell Incline Bench Press']]);
  return exerciseView(page, LIFT);
}

async function crash(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __samePage: boolean }).__samePage = true;
    window.dispatchEvent(new Event('anygym:crash-probe'));
  });
  const screen = page.getByTestId('app-error');
  await expect(screen).toBeVisible();
  return screen;
}
/** Notes every look the screen's buttons take from now on, so a check that ends in a few milliseconds is still seen. */
const watchButtons = (page: Page) =>
  page.evaluate(() => {
    const screen = document.querySelector('[data-testid="app-error"]')!;
    const looks: string[] = ((window as unknown as { __looks: string[] }).__looks = []);
    const note = () => looks.push([...screen.querySelectorAll('button')].map((b) => `${b.textContent}${b.disabled ? ' (disabled)' : ''}`).join(' | '));
    new MutationObserver(note).observe(screen, { subtree: true, childList: true, characterData: true, attributes: true });
  });
const buttonLooks = (page: Page) => page.evaluate(() => (window as unknown as { __looks: string[] }).__looks);
const samePage = (page: Page) => page.evaluate(() => (window as unknown as { __samePage?: boolean }).__samePage === true);

/** Neither store takes the pending rows: localStorage refuses them and so does their IndexedDB copy. */
const refuseDrafts = (page: Page) =>
  page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    const setItem = Storage.prototype.setItem;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'kv' && (args[0] as { key?: unknown } | null)?.key === 'anygym-drafts') throw new DOMException('disk full', 'QuotaExceededError');
      return put.apply(this, args);
    };
    Storage.prototype.setItem = function (this: Storage, k: string, v: string) {
      if (k === 'anygym-drafts') throw new DOMException('disk full', 'QuotaExceededError');
      return setItem.call(this, k, v);
    };
    (window as unknown as { __storesWork: () => void }).__storesWork = () => {
      IDBObjectStore.prototype.put = put;
      Storage.prototype.setItem = setItem;
    };
  });

/** Checks a set that no store takes: its write fails, and so do both copies of its pending row. */
async function logOnlyInMemory(page: Page) {
  const view = await startLift(page);
  await refuseDrafts(page);
  await failSetWrites(page, 1000);
  await checkCurrent(view).tap();
  await expect(page.getByText('Could not save that set').first()).toBeVisible();
}

test.beforeEach(() => allowConsoleErrors(/Crash probe|disk full|QuotaExceeded/));

test('everything stored: it says so, and Reload brings the workout back', async ({ page }) => {
  const view = await startLift(page);
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);
  const url = page.url();

  const screen = await crash(page);
  await expect(screen).toContainText(SAVED);
  await expect(screen.getByRole('button')).toHaveCount(1);
  await screen.getByRole('button', { name: 'Reload' }).tap();
  await expect(page).toHaveURL(url);
  await expect(loggedRows(exerciseView(page, LIFT))).toHaveCount(1);
});

test('a set only in memory: never called saved, never dropped by Reload, kept once Try again stores it', async ({ page }) => {
  await storageFullOnSets(page);
  await logOnlyInMemory(page);

  const screen = await crash(page);
  await expect(screen).toContainText(NOT_SAVED);
  await expect(screen).not.toContainText('is saved');
  await expect(screen.getByRole('button', { name: 'Reload', exact: true })).toHaveCount(0);
  expect(await samePage(page)).toBe(true);

  // Storage still refuses: it stays, and says so. While it checks, the button says so and takes no
  // tap, and the way out stays open.
  const again = screen.getByRole('button', { name: 'Try again' });
  await watchButtons(page);
  await expect(again).toBeEnabled();
  await again.tap();
  await expect(screen).toContainText(STILL_NOT_SAVED);
  await expect(again).toBeEnabled();
  const looks = await buttonLooks(page);
  expect(looks).toContain('Checking (disabled) | Reload and lose the last change');
  expect(looks.filter((l) => l.includes('Checking') && !l.includes('Checking (disabled)'))).toEqual([]);
  expect(await samePage(page)).toBe(true);

  await page.evaluate(() => (window as unknown as { __storesWork: () => void }).__storesWork());
  await failSetWrites(page, 0);
  await again.tap();
  await expect(screen).toContainText(SAVED);
  await screen.getByRole('button', { name: 'Reload', exact: true }).tap();

  // The set comes back as it was: checked, not stored yet, with its own Try again.
  await expect(page.getByTestId('app-error')).toHaveCount(0);
  await expect(exerciseView(page, LIFT)).toBeVisible();
  await expect(page.getByText('Could not save that set').first()).toBeVisible();
});

test('nobody is trapped: the unsaved change can be given up in plain words', async ({ page }) => {
  await storageFullOnSets(page);
  await logOnlyInMemory(page);
  const screen = await crash(page);
  await expect(screen).toContainText(NOT_SAVED);
  await screen.getByRole('button', { name: 'Reload and lose the last change' }).tap();
  await expect(page.getByTestId('app-error')).toHaveCount(0);
  await expect(exerciseView(page, LIFT)).toBeVisible();
  await expect(loggedRows(exerciseView(page, LIFT))).toHaveCount(0);
});

test('its title, words and both buttons start at one left edge, also at the largest text @matrix', async ({ page }) => {
  await storageFullOnSets(page);
  await logOnlyInMemory(page);
  const screen = await crash(page);
  await expect(screen.getByRole('button')).toHaveCount(2);
  // The left edge of every line of words, as drawn.
  const edges = () =>
    screen.evaluate((el) => {
      const out = new Set<number>();
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width > 1) out.add(Math.round(r.left));
      }
      return [...out];
    });
  expect(await edges()).toHaveLength(1);
  await largestTextExact(page);
  expect(await edges()).toHaveLength(1);
});
