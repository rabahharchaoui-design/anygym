// PLAN PERF1 (A, G): the screen switching walk (tests/perf1-walk*.spec.ts). A realistic phone (about
// 150 finished workouts over a year, 30 runs, three gyms, past the intake) walks the tabs (first visits,
// then three more rounds), pushes and pops History workouts, one lift's History and records, Badges,
// Gyms and a gym, Quick, Start workout and Finish, each measured from inside the page
// (switchProbe.ts). Writes reports/perf1/raw/<PERF1_LABEL>-<engine>.json; scripts/perf1-table.mjs
// turns the files into the before and after table.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '../fixtures';
import { seedHistory } from './history-fixture';
import { pastIntake } from './quick';
import { runRow } from './run';
import { slowDown } from './perf';
import { CONTENT, installSwitchProbe, measureSwitch, type SwitchResult } from './switchProbe';
import { dbAll, dbPut, checkCurrent, pickExercises } from '../workout-helpers';

const DAY = 86_400_000;
type Row = { step: string; visit: 'first' | 'later'; r: SwitchResult };

/** The realistic phone: past the intake, a year of workouts in two gyms plus a third gym, 30 runs. */
export async function seedRealistic(page: Page): Promise<void> {
  await pastIntake(page);
  const h = await seedHistory(page, { weeks: 52 });
  const runs = Array.from({ length: 30 }, (_, i) => ({ ...runRow(`perf-run-${i}`, 3_000 + (i % 5) * 1_000, Date.now() - (i * 3 + 1) * DAY - 7 * 3_600_000), autoPauses: [] }));
  await dbPut(page, { runs, gyms: [{ ...h.kgGym, id: 'perf-hotel', name: 'Hotel gym', isActive: false }] });
  expect((await dbAll(page, 'sessions')).length).toBeGreaterThan(120);
}

export function walkFor(engine: 'webkit' | 'chromium-4x') {
  return async ({ page }: { page: Page }) => {
    test.setTimeout(600_000);
    const windowMs = engine === 'webkit' ? 1200 : 2500;
    await page.addInitScript(installSwitchProbe);
    await seedRealistic(page);
    await page.reload();
    await expect(page.getByTestId('build-card').or(page.getByTestId('day-card-title'))).toBeVisible();
    await page.waitForTimeout(2500); // the idle preloads and fonts have settled
    if (engine !== 'webkit') expect(await slowDown(page, 4)).toBe(4);
    const rows: Row[] = [];
    const seen = new Set<string>();
    const step = async (name: string, act: () => Promise<void>, content: string) => {
      const r = await measureSwitch(page, act, content, windowMs);
      rows.push({ step: name, visit: seen.has(name) ? 'later' : 'first', r });
      seen.add(name);
      await page.waitForTimeout(250);
    };
    const tab = (id: string) => () => page.getByTestId(`tab-${id}`).tap();
    const back = (label: string) => () => page.getByRole('link', { name: label, exact: true }).or(page.getByRole('button', { name: label, exact: true })).first().tap();
    const TABS: Array<[string, string, string]> = [
      ['Plan tab', 'plan', CONTENT.plan],
      ['Run tab', 'run', CONTENT.run],
      ['History tab', 'history', CONTENT.history],
      ['You tab', 'you', CONTENT.you],
      ['Today tab', 'today', CONTENT.today],
    ];
    for (let round = 0; round < 4; round++) for (const [name, id, c] of TABS) await step(name, tab(id), c);

    // History workouts: push, pop; three times (the first is the first visit).
    await step('History tab', tab('history'), CONTENT.history);
    for (let i = 0; i < 3; i++) {
      await step('Push a History workout', () => page.getByTestId('history-row').nth(i * 2).tap(), CONTENT.historyDetail);
      await step('Pop back to History', back('Back to History'), CONTENT.history);
    }
    // One lift's History and records from a workout, twice.
    for (let i = 0; i < 2; i++) {
      await page.getByTestId('history-row').nth(1 + i).tap();
      await expect(page.getByTestId('history-set').first()).toBeVisible();
      await page.waitForTimeout(400);
      await step('Push History and records (a lift)', () => page.getByTestId('history-lift-link').first().tap(), CONTENT.lift);
      await step('Pop back to the workout', back('Back to workout'), CONTENT.historyDetail);
      await back('Back to History')();
      await expect(page.getByTestId('history-row').first()).toBeVisible();
      await page.waitForTimeout(400);
    }
    // You: Badges, Gyms and a gym, twice.
    await step('You tab', tab('you'), CONTENT.you);
    for (let i = 0; i < 2; i++) {
      await step('Push Badges', () => page.getByTestId('settings-badges').tap(), CONTENT.badges);
      await step('Pop back to You', back('Back to You'), CONTENT.you);
      await step('Push Gyms', () => page.getByTestId('settings-gyms').tap(), CONTENT.gyms);
      await step('Push a gym', () => page.getByTestId('gyms-list').getByRole('link').first().or(page.getByTestId('gyms-list').getByRole('button').first()).first().tap(), CONTENT.gym);
      await step('Pop back to Gyms', back('Back to Gyms'), CONTENT.gyms);
      await step('Pop back to You', back('Back to You'), CONTENT.you);
    }
    // Quick, twice.
    await step('Today tab', tab('today'), CONTENT.today);
    for (let i = 0; i < 2; i++) {
      await step('Push Quick', () => page.getByTestId('build-card').tap(), CONTENT.quick);
      await step('Pop back to Today', back('Back to Today'), CONTENT.today);
    }
    // Start a workout, log a set, Finish.
    await step('Start workout', () => page.getByTestId('quick-card').tap(), CONTENT.workout);
    await pickExercises(page, [['incline bench', 'Barbell Incline Bench Press']]);
    // Every planned set, so Finish goes straight to the finish screen (no "sets left" question).
    for (let i = 0; i < 6 && (await checkCurrent(page).count()); i++) {
      await checkCurrent(page).tap();
      await page.waitForTimeout(700);
    }
    await page.getByRole('button', { name: 'Back to the list' }).tap();
    await page.waitForTimeout(600);
    await step('Finish', () => page.getByRole('button', { name: 'Finish', exact: true }).tap(), CONTENT.finish);

    const label = process.env.PERF1_LABEL ?? 'run';
    mkdirSync('reports/perf1/raw', { recursive: true });
    writeFileSync(`reports/perf1/raw/${label}-${engine}.json`, `${JSON.stringify(rows, null, 1)}\n`);
    for (const { step: s, visit, r } of rows) console.log(`perf1 ${engine} ${s} (${visit}): content ${Math.round(r.contentMs)} skeleton ${Math.round(r.skeletonMs)} blank ${Math.round(r.blankMs)} gap ${Math.round(r.longestFrameMs)} vt ${Math.round(r.transitionMs)} mounts ${r.mounts}`);
  };
}

