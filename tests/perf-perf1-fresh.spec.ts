// PLAN PERF1 (B, G): a screen drawn again from what it showed last (db/warmLive.ts) NEVER shows data a
// write has changed. Each case first shows the screens (so they are kept), then writes through the
// app, then returns, and checks every frame of the return: not one frame with the old data.
// A set logged and then deleted; a workout finished; a backup restored (History, Today and You); a
// discard and its Undo; a gym switched. iPhone 15 and iPhone SE.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { logFirstWorkSet, pastIntake } from './helpers/quick';
import { CONTENT, installSwitchProbe, measureSwitch, type SwitchResult } from './helpers/switchProbe';
import { bar185, dbAll, dbPut, pickExercises, seedFinished } from './workout-helpers';

test.describe.configure({ retries: 0 });
test.beforeEach(({}, info) => {
  test.skip(!['iPhone 15', 'iPhone SE'].includes(info.project.name), 'iPhone 15 and iPhone SE');
});

const tab = (page: Page, id: string) => () => page.getByTestId(`tab-${id}`).tap();
const text = (s: string) => `(main.textContent || '').includes(${JSON.stringify(s)})`;
const rows = `main.querySelectorAll('[data-testid="history-row"]').length`;

function fresh(r: SwitchResult, what: string) {
  const say = `${what}: ${JSON.stringify(r)}`;
  expect(r.staleFrames, say).toBe(0);
  expect(r.contentMs, say).toBeGreaterThan(0);
}

/** Past the intake, with one earlier bench workout of three sets (so its weight is known). */
async function opened(page: Page) {
  await page.addInitScript(installSwitchProbe);
  await pastIntake(page);
  await seedFinished(page, { 'barbell-incline-bench-press': [1, 2, 3].map(() => ({ reps: 8, load: bar185 })) });
  await page.reload();
  await expect(page.getByTestId('build-card')).toBeVisible();
}

/** Shows History and then Today, so both are kept. */
async function keepTabs(page: Page, ids = ['history', 'you', 'today']) {
  for (const id of ids) {
    await tab(page, id)();
    await page.waitForTimeout(500);
  }
}

async function startAndLog(page: Page) {
  await page.getByTestId('quick-card').tap();
  await pickExercises(page, [['incline bench', 'Barbell Incline Bench Press']]);
  await logFirstWorkSet(page);
  await expect.poll(async () => (await dbAll<{ kind: string; sessionId: string }>(page, 'sets')).filter((x) => x.kind === 'work' && !x.sessionId.startsWith('seed-')).length).toBe(1);
}

test('a set logged, then deleted, is on Today the moment it shows again', async ({ page }) => {
  await opened(page);
  await keepTabs(page);
  await startAndLog(page);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  const minimize = () => page.getByRole('button', { name: 'Minimize workout' }).first().tap();
  // The kept Today had no workout: its Quick row must never show; the resume line says 1 set.
  const stale = `return !!main.querySelector('[data-testid="quick-card"]') || ${text('0 sets')}`;
  fresh(await measureSwitch(page, minimize, `return ${text('in progress · 1 set')}`, 1500, stale), 'Today after a set');
  await tab(page, 'history')();
  await page.waitForTimeout(400);
  fresh(await measureSwitch(page, tab(page, 'today'), `return ${text('in progress · 1 set')}`, 1200, stale), 'Today again');
  // The set deleted in the workout: the kept Today (1 set) never shows again.
  await page.getByRole('button', { name: /Resume/ }).tap();
  await page.getByRole('button', { name: /Barbell Incline Bench Press/ }).first().tap();
  await page.getByTestId('set-row').last().tap();
  await page.getByRole('dialog', { name: 'Edit set' }).getByRole('button', { name: 'Delete set' }).tap();
  await expect.poll(async () => (await dbAll<{ kind: string; sessionId: string }>(page, 'sets')).filter((x) => x.kind === 'work' && !x.sessionId.startsWith('seed-')).length).toBe(0);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  fresh(await measureSwitch(page, minimize, `return ${text('in progress · 0 sets')}`, 1500, `return ${text('1 set')}`), 'Today after a delete');
});

test('a finished workout is in History the moment it opens', async ({ page }) => {
  await opened(page);
  await keepTabs(page);
  await startAndLog(page);
  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByTestId('finish-sets')).toHaveText('1');
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(page.getByTestId('build-card')).toBeVisible();
  await page.waitForTimeout(400);
  const first = `main.querySelector('[data-testid="history-row"]')`;
  const r = await measureSwitch(page, tab(page, 'history'), `return ${rows} === 2 && ${first}.textContent.includes('1 set')`, 1200, `return ${rows} === 1 || (${rows} > 0 && ${first}.textContent.includes('3 sets'))`);
  fresh(r, 'History after Finish');
});

test('a restored backup is on History, Today and You the moment each shows', async ({ page }) => {
  // As tests/backup.spec.ts: no share sheet, so Back up downloads the file.
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
  });
  await opened(page);
  await page.goto('./#/settings');
  await expect(page.getByTestId('backup')).toBeVisible();
  await page.waitForTimeout(500);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  const path = (await download.path())!;
  expect(JSON.parse(readFileSync(path, 'utf8')).tables.sessions).toHaveLength(1);
  // After the backup: a second workout and a hotel gym in use (written straight, then the app reloads).
  type Gym = { id: string; name: string; isActive: boolean; equipmentCheckedAt?: number; [k: string]: unknown };
  const base = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { gyms: [{ ...base, isActive: false }, { ...base, id: 'perf1-hotel', name: 'Hotel B', isActive: true, equipmentCheckedAt: Date.now() }] });
  await seedFinished(page, { 'barbell-back-squat': [{ reps: 5, load: bar185 }] }, 1);
  await page.reload();
  await keepTabs(page, ['history', 'today', 'you']);
  await expect(page.getByTestId('settings-gyms-value')).toContainText('Hotel B');
  await page.getByTestId('restore-file').setInputFiles(path);
  const replace = page.getByTestId('restore-replace');
  await replace.tap();
  await replace.tap();
  await expect(page.getByText('Restored 1 workout')).toBeVisible();
  await page.waitForTimeout(300);
  fresh(await measureSwitch(page, tab(page, 'history'), `return ${rows} === 1`, 1200, `return ${rows} === 2`), 'History after a restore');
  await page.waitForTimeout(300);
  const pill = `(main.querySelector('[data-testid="gym-pill"]')?.textContent || '')`;
  fresh(await measureSwitch(page, tab(page, 'today'), `return ${pill}.includes(${JSON.stringify(base.name)})`, 1200, `return ${pill}.includes('Hotel B')`), 'Today after a restore');
  await page.waitForTimeout(300);
  const gyms = `(main.querySelector('[data-testid="settings-gyms-value"]')?.textContent || '')`;
  fresh(await measureSwitch(page, tab(page, 'you'), `return ${gyms}.length > 0 && !${gyms}.includes('Hotel B')`, 1200, `return ${gyms}.includes('Hotel B')`), 'You after a restore');
});

test('a discard and its Undo are on Today the moment it shows again', async ({ page }) => {
  await opened(page);
  await keepTabs(page);
  await page.getByTestId('quick-card').tap();
  await expect(page).toHaveURL(/#\/workout\//);
  // As gate 3.5g (9): an empty workout left behind; Today drawn again offers Discard.
  // The exercise picker opens on an empty workout: Back closes it, then the workout is minimized.
  const picker = page.getByRole('dialog', { name: 'Add exercise' });
  await expect(picker).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(picker).toHaveCount(0);
  const minimize = page.getByRole('button', { name: 'Minimize workout' }).first();
  await expect(minimize.or(page.getByTestId('discard-empty'))).toBeVisible();
  if (await minimize.isVisible()) await minimize.tap();
  await expect(page.getByTestId('discard-empty')).toBeVisible();
  await page.getByTestId('discard-empty').tap();
  await expect(page.getByText('in progress')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(page.getByText(/in progress/)).toBeVisible();
  await tab(page, 'history')();
  await page.waitForTimeout(400);
  // Undone: the workout is back, never the kept "no workout" Today.
  fresh(await measureSwitch(page, tab(page, 'today'), `return ${text('in progress')}`, 1200, `return !!main.querySelector('[data-testid="quick-card"]')`), 'Today after Undo');
  await page.getByTestId('discard-empty').tap();
  await expect(page.getByText(/in progress/)).toHaveCount(0);
  await tab(page, 'history')();
  await page.waitForTimeout(400);
  fresh(await measureSwitch(page, tab(page, 'today'), CONTENT.today, 1200, `return ${text('in progress')}`), 'Today after a discard');
});

test('a gym switched is on You the moment it shows again', async ({ page }) => {
  await opened(page);
  type Gym = { id: string; name: string; isActive: boolean; createdAt: number; [k: string]: unknown };
  const base = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, { gyms: [{ ...base, id: 'perf1-harbor', name: 'Harbor Hotel', isActive: false, createdAt: base.createdAt + 5, equipmentCheckedAt: Date.now() }] });
  await page.reload();
  await keepTabs(page, ['you', 'history', 'today']);
  await page.getByTestId('gym-pill').first().tap();
  await page.getByRole('dialog').getByTestId('gym-perf1-harbor').tap();
  await expect(page.getByTestId('gym-pill').first()).toContainText('Harbor Hotel');
  await page.waitForTimeout(400);
  const gyms = `(main.querySelector('[data-testid="settings-gyms-value"]')?.textContent || '')`;
  fresh(await measureSwitch(page, tab(page, 'you'), `return ${gyms}.startsWith('Harbor Hotel')`, 1200, `return ${gyms}.startsWith(${JSON.stringify(base.name)})`), 'You after a gym switch');
});
