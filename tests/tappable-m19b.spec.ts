import { expect, test, type Locator, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { pastIntake, usePlan } from './helpers/quick';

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

test('M19b Run: Turn on GPS is one real button, the settings sheet ends on a real Done @matrix', async ({ page }) => {
  await gotoRun(page);
  const chip = page.getByTestId('gps-chip');
  await expect(chip).toBeVisible();
  if ((await chip.getAttribute('data-tone')) === 'off') {
    // PLAN M19d: location off: the card's Turn on GPS is the one real button; the chip is a plain status.
    const turnOn = page.getByRole('button', { name: 'Turn on GPS' });
    await expect(turnOn).toHaveCount(1);
    await expect(turnOn).toHaveAttribute('data-variant', 'primary');
    await big(turnOn, 'Turn on GPS');
    await expect(chip).toHaveText('GPS off');
  } else await big(chip, 'GPS chip');
  await page.getByTestId('run-settings').tap();
  const done = page.getByTestId('run-settings-done');
  await expect(done).toBeVisible();
  await expect(done).toHaveAttribute('data-variant', 'primary');
  await big(done, 'Done');
  await shotIn(page, DIR, 'run-settings-done');
  await done.tap();
  await expect(page.getByTestId('run-settings-sheet')).toHaveCount(0);
});

test('M19b You: On/Off is a square cut switch, lb/kg a square cut segmented control, both follow a tap @matrix', async ({ page }) => {
  await pastIntake(page);
  await page.goto('./#/settings');
  const haptics = page.getByRole('switch', { name: /Haptics/ });
  await expect(haptics).toBeAttached();
  const row = page.locator('label', { has: haptics });
  await row.scrollIntoViewIfNeeded();
  const track = row.locator('[data-switch-track]');
  const look = () =>
    track.evaluate((t) => {
      const k = t.firstElementChild as HTMLElement;
      const ts = getComputedStyle(t);
      const tb = t.getBoundingClientRect();
      const kb = k.getBoundingClientRect();
      return { radius: ts.borderTopLeftRadius, knobRadius: getComputedStyle(k).borderTopLeftRadius, border: ts.borderTopColor, knob: getComputedStyle(k).backgroundColor, right: kb.left - tb.left > tb.width / 2 - kb.width / 2 };
    });
  const wasOn = await haptics.isChecked();
  await expect.poll(async () => (await look()).right).toBe(wasOn);
  const first = await look();
  expect(first.radius).toBe('0px');
  expect(first.knobRadius).toBe('0px');
  expect(first.knob).toBe(wasOn ? 'rgb(159, 211, 255)' : 'rgb(138, 144, 153)');
  await big(row, 'Haptics row');
  await row.tap();
  await expect(haptics).toBeChecked({ checked: !wasOn });
  await expect.poll(async () => (await look()).right).toBe(!wasOn);
  await expect(row).toContainText(wasOn ? 'Off' : 'On');
  await shotIn(page, DIR, 'you-switch');
  // lb/kg and the other choices: a framed, square cut segmented control with a line between options.
  for (const id of ['settings-distance', 'settings-measure']) {
    const group = page.getByTestId(id);
    if (!(await group.count())) continue;
    await group.scrollIntoViewIfNeeded();
    const g = await group.evaluate((el) => {
      const s = getComputedStyle(el);
      const opts = Array.from(el.querySelectorAll('[role="radio"]'));
      return { border: s.borderTopWidth, radius: s.borderTopLeftRadius, dividers: opts.slice(1).every((o) => getComputedStyle(o).borderLeftWidth === '1px') };
    });
    expect(g, id).toEqual({ border: '1px', radius: '0px', dividers: true });
    for (const r of await group.getByRole('radio').all()) await big(r, `${id} option`);
  }
  await shotIn(page, DIR, 'you-segmented');
});
