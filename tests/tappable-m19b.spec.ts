import { expect, test, type Locator, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { usePlan } from './helpers/quick';

// PLAN M19b (docs/ux-polish-m19.md): anything tappable looks tappable. The controls the doc names get
// the app's own patterns: the underlined quiet link (Preview, Change day, Edit gyms, Turn on GPS),
// the row with a chevron (Pick exercises myself), the words over a line (Run settings Done). Each is
// at least 44 pt. Phones: the 320 floor and the three iPhones.
const PHONES = ['320 floor', 'iPhone SE', 'iPhone 15', 'iPhone 17 Pro Max'];
const DIR = 'reports/monolith/m19b';

test.beforeEach(() => {
  test.skip(!PHONES.includes(test.info().project.name), 'M19b: the 320 floor and the three iPhones');
});

async function big(l: Locator, what: string) {
  const b = (await l.boundingBox())!;
  expect(b.height, `${what}: 44 pt tall`).toBeGreaterThanOrEqual(44);
  expect(b.width, `${what}: 44 pt wide`).toBeGreaterThanOrEqual(44);
}

/** An underlined word in white (the underlined quiet link). */
async function underlined(l: Locator, what: string) {
  const s = await l.evaluate((el) => {
    const t = (el.querySelector('span') ?? el) as HTMLElement;
    const c = getComputedStyle(t);
    const own = getComputedStyle(el);
    return { line: own.textDecorationLine || c.textDecorationLine, color: c.color };
  });
  expect(s.line, `${what}: underlined`).toContain('underline');
  expect(s.color, `${what}: white words`).toBe('rgb(255, 255, 255)');
  await big(l, what);
}

const gotoRun = async (page: Page) => {
  await page.goto('./#/run');
  await expect(page.getByTestId('run-settings')).toBeVisible();
};

test('M19b Today: Preview and Change day are underlined links, Pick exercises myself has a chevron @matrix', async ({ page }) => {
  await usePlan(page);
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Change day' })).toBeVisible();
  await underlined(page.getByRole('button', { name: 'Change day' }), 'Change day');
  if (await page.getByTestId('day-preview').count()) await underlined(page.getByTestId('day-preview'), 'Preview');
  const quick = page.getByTestId('quick-card');
  await quick.scrollIntoViewIfNeeded();
  await expect(quick.locator('svg')).toHaveCount(1);
  await big(quick, 'Pick exercises myself');
  await shotIn(page, DIR, 'today-links');
  // The gym sheet's way to Settings.
  await page.getByTestId('gym-pill').tap();
  const edit = page.getByRole('dialog', { name: 'Gyms' }).getByTestId('edit-gyms');
  await expect(edit).toBeVisible();
  await underlined(edit, 'Edit gyms');
  await shotIn(page, DIR, 'gym-sheet-edit-gyms');
});

test('M19b Run: Turn on GPS reads as a link, the settings sheet ends on a real Done @matrix', async ({ page }) => {
  await gotoRun(page);
  const chip = page.getByTestId('gps-chip');
  await expect(chip).toBeVisible();
  if ((await chip.getAttribute('data-tone')) === 'off') {
    const face = chip.locator('span').first();
    expect(await face.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain('underline');
  }
  await big(chip, 'GPS chip');
  await page.getByTestId('run-settings').tap();
  const done = page.getByTestId('run-settings-done');
  await expect(done).toBeVisible();
  await expect(done).toHaveAttribute('data-variant', 'primary');
  await big(done, 'Done');
  await shotIn(page, DIR, 'run-settings-done');
  await done.tap();
  await expect(page.getByTestId('run-settings-sheet')).toHaveCount(0);
});
