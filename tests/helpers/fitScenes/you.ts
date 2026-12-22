// PLAN FIT2: the You tab, its sub screens and sheets, the gym sheets, and the load error states.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '../../fixtures';
import { dbAll, dbPut, usePlan } from '../../workout-helpers';
import type { Step } from './types';

const IMPORT_FIXTURE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'lib', 'import', '__tests__', 'fixtures', 'synthetic-import-v1.json');
const LIST = 'a list or reference page: it grows with what is saved';
type Gym = { id: string; name: string; type: string; city?: string; isActive: boolean; equipment: string[]; createdAt: number; lastUsedAt?: number; equipmentCheckedAt?: number; [k: string]: unknown };

export async function you(page: Page, step: Step) {
  await page.goto('./#/settings');
  await expect(page.getByTestId('backup')).toBeVisible();
  await step(page, 'You', 'MAY SCROLL', 'the settings list (name, level, badges, gyms, units, rest, coach, data, help, about): a reference page');
  await page.getByTestId('settings-badges').tap();
  await expect(page.getByTestId('badges-grid')).toBeVisible();
  await step(page, 'Badges', 'MAY SCROLL', `the badge grid: ${LIST}`);
  await page.goto('./#/settings');
  // Auto level up asks once before it turns on.
  await page.getByTestId('settings-coach').getByText('Auto level up', { exact: true }).tap();
  await expect(page.getByTestId('auto-sheet')).toBeVisible();
  await step(page, 'Auto level up sheet', 'MUST FIT', 'one decision: turn it on or not', { primary: page.getByTestId('auto-sheet').getByRole('button', { name: /Turn (it )?on/ }) });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('auto-sheet')).toHaveCount(0);
  await page.getByTestId('report-problem').tap();
  await expect(page.getByTestId('report-text')).toBeVisible();
  await step(page, 'Report a problem sheet', 'MUST FIT', 'a short form with one Send', { primary: page.getByTestId('report-send') });
  await page.keyboard.press('Escape');
  await page.getByTestId('import-file').setInputFiles(IMPORT_FIXTURE);
  await expect(page).toHaveURL(/#\/settings\/import$/);
  await expect(page.getByTestId('import-summary')).toBeVisible();
  await step(page, 'Import review', 'MAY SCROLL', `every imported exercise and set to check: ${LIST}`, { primary: page.getByTestId('import-confirm') });
  // Restore: a real backup file (Back up downloads when the phone cannot share files).
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true });
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true });
  });
  await page.goto('./#/settings');
  await page.reload();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').tap()]);
  await page.getByTestId('restore-file').setInputFiles(await download.path());
  await expect(page.getByTestId('restore-summary')).toBeVisible();
  await step(page, 'Restore backup sheet', 'MUST FIT', 'a confirmation: merge or replace', { primary: page.getByTestId('restore-merge') });
}

export async function gyms(page: Page, step: Step) {
  await usePlan(page);
  const base = (await dbAll<Gym>(page, 'gyms')).find((g) => g.isActive)!;
  const hotel: Gym = { ...base, id: 'fit-hotel', name: 'Harbor Hotel', city: 'Port Vale', type: 'hotel', isActive: false, createdAt: base.createdAt + 5 };
  delete hotel.lastUsedAt;
  delete hotel.equipmentCheckedAt;
  const home: Gym = { ...base, id: 'fit-home', name: 'Home', city: 'Port Vale', type: 'home', isActive: false, createdAt: base.createdAt + 6, equipment: ['dumbbells', 'adjustable_bench'], equipmentCheckedAt: 1 };
  await dbPut(page, { gyms: [hotel, home] });
  await page.goto('./#/settings/gyms');
  await expect(page.getByTestId('gyms-list')).toBeVisible();
  await step(page, 'Gyms', 'MAY SCROLL', `every saved gym: ${LIST}`);
  await page.getByTestId('settings-new-gym').tap();
  await expect(page.getByTestId('new-gym')).toBeVisible();
  await step(page, 'New gym sheet', 'MUST FIT', 'a short form (kind of place, name, city, unit) with one Add', { primary: page.getByTestId('add-gym') });
  await page.keyboard.press('Escape');
  await page.goto(`./#/settings/gyms/${base.id}`);
  await expect(page.getByTestId('detail-name')).toBeVisible();
  await step(page, 'Gym detail', 'MUST FIT', 'a short form about one gym (name, city, unit, equipment and weights links)');
  await page.getByTestId('detail-equipment').tap();
  await expect(page.getByTestId('gym-equipment')).toBeVisible();
  await step(page, 'Equipment check', 'MAY SCROLL', 'the whole equipment checklist (30+ items) and the dumbbell rack');
  await page.goto(`./#/settings/gyms/${base.id}/weights`);
  await expect(page.getByRole('heading', { name: 'Equipment weights' })).toBeVisible();
  await step(page, 'Equipment weights', 'MAY SCROLL', `every bar and machine weight of the gym: ${LIST}`);
  // The gym switch sheet from Today, the check of an unconfirmed gym, the preview of a switch.
  await page.goto('./');
  await page.getByTestId('gym-pill').first().tap();
  await expect(page.getByTestId('gym-sheet')).toBeVisible();
  await step(page, 'Gym switch sheet', 'MUST FIT', 'one decision: which gym (three saved gyms)');
  await page.getByTestId('new-gym-row').tap();
  await expect(page.getByTestId('new-gym')).toBeVisible();
  await step(page, 'New gym sheet (from the switch)', 'MUST FIT', 'the same short form inside the gym sheet', { primary: page.getByTestId('add-gym') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTestId('gym-pill').first().tap();
  await page.getByTestId('gym-fit-hotel').tap();
  await expect(page.getByTestId('gym-check')).toBeVisible();
  await step(page, '"What does it have?" sheet', 'MAY SCROLL', 'the gym\'s whole equipment list to check (30+ items); Looks right stays pinned', { primary: page.getByTestId('gym-check-ok') });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // A switch in a workout shows what changes first.
  await page.getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  await page.getByTestId('gym-pill').first().tap().catch(() => undefined);
  const home2 = page.getByTestId('gym-fit-home');
  if (await home2.isVisible().catch(() => false)) {
    await home2.tap();
    const preview = page.getByTestId('switch-preview');
    if (await preview.isVisible({ timeout: 4000 }).catch(() => false)) await step(page, 'Switch gym preview', 'MUST FIT', 'a confirmation: what changes, Switch or Stay', { primary: page.getByTestId('switch-confirm') });
  }
}

export async function errors(page: Page, step: Step) {
  await page.addInitScript(() => ((window as unknown as { __anygymFailReads: boolean }).__anygymFailReads = true));
  await page.goto('./#/history');
  await expect(page.getByTestId('load-error')).toBeVisible();
  await step(page, 'Load error (History)', 'MUST FIT', 'one message and Try again', { primary: page.getByRole('button', { name: 'Try again', exact: true }) });
  await page.goto('./#/');
  await expect(page.getByTestId('load-error')).toBeVisible();
  await step(page, 'Load error (Today)', 'MUST FIT', 'one message and Try again', { primary: page.getByRole('button', { name: 'Try again', exact: true }) });
}
