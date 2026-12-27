// PLAN 7.5 (SPEC 0.4 "Everything works offline after first load"): one online visit to Today only,
// then no signal, then screens this phone has never opened. ship-7.3.spec.ts walks a longer way but
// imports the screens' files first; here nothing does, and every file must come from the service
// worker's own copy. Exercise photos are the known exception (saved in the background or when first
// seen): one that is not on the phone shows its honest note. The other half, a never opened move whose
// photos were saved in time, is codex-tfa-first-offline-demo.spec.ts.
import { expect, test, type Page } from './fixtures';
import { closeFormSheet, openInfo } from './helpers/demo';
import { allFromSavedCopy, opened, openedOnceThenOffline } from './helpers/firstVisitOffline';
import { keptPhotos, onMobileData } from './helpers/offline';
import { waitForTargets } from './helpers/quick';
import { checkCurrent, exerciseView, loggedRows, pickExercises } from './workout-helpers';

const SQUAT = 'barbell-back-squat';
const title = (app: Page, name: string) => app.getByRole('heading', { level: 1, name, exact: true });
const tab = (app: Page, name: string) => app.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).tap();
const back = (app: Page, to: string) => app.locator(`[aria-label="Back to ${to}" i]:visible`).first().tap();

test.afterEach(async ({ context }) => context.setOffline(false));

test('@matrix offline after one visit to Today: a workout, exercise info, History and records, Finish and History all open', async ({ page, context }) => {
  // On mobile data the gym's demos are not saved ahead, so the squat's photos are truly not on the phone.
  await onMobileData(page);
  const { app, files } = await openedOnceThenOffline(page, context);

  await app.getByTestId('quick-card').tap();
  await expect(app).toHaveURL(/#\/workout\//);
  await pickExercises(app, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(app, SQUAT);
  await view.getByTestId('weight-cell').first().tap();
  const picker = app.getByRole('dialog', { name: 'Pick the weight', exact: true });
  await picker.getByRole('button', { name: 'Add 45 lb plate to each side', exact: true }).tap();
  await expect(picker.getByTestId('plate-total')).toHaveText('135lb');
  await picker.getByRole('button', { name: 'Done', exact: true }).tap();
  await checkCurrent(view).tap();
  await expect(loggedRows(view)).toHaveCount(1);

  // Exercise info: its photos are not on the phone, so the honest note stands in and no picture is broken.
  expect((await keptPhotos(app)).filter((photo) => photo.startsWith('Barbell_Squat/'))).toEqual([]);
  const info = await openInfo(app, 'Barbell Back Squat');
  await expect(info.getByText('Photos show when you are back online')).toBeVisible();
  const broken = () => info.locator('img').evaluateAll((all) => (all as HTMLImageElement[]).filter((i) => getComputedStyle(i).visibility !== 'hidden' && i.complete && i.naturalWidth === 0).length);
  await expect.poll(broken).toBe(0);
  await expect(info.getByTestId('muscle-card')).toBeVisible();
  await info.getByTestId('info-lift-history').tap();
  await expect(app).toHaveURL(new RegExp(`#/history/exercise/${SQUAT}$`));
  await expect(title(app, 'Barbell Back Squat')).toBeVisible();
  await expect(app.getByText('Nothing logged yet')).toBeVisible();
  await opened(app);

  await back(app, 'workout');
  await closeFormSheet(app);
  await expect(loggedRows(view)).toHaveCount(1);
  await app.getByRole('button', { name: 'Back to the list' }).tap();
  await app.getByRole('button', { name: 'Finish', exact: true }).tap();
  await app.getByTestId('finish-ask').getByRole('button', { name: 'Finish anyway', exact: true }).tap();
  await expect(app.getByTestId('finish-sets')).toHaveText('1');
  await app.getByRole('button', { name: 'Done', exact: true }).tap();
  await expect(title(app, 'Today')).toBeVisible();

  await tab(app, 'History');
  await expect(title(app, 'History')).toBeVisible();
  await expect(app.getByTestId('history-row')).toHaveCount(1);
  await app.getByTestId('history-row').tap();
  await expect(app.getByTestId('history-set')).toHaveCount(1);
  await app.getByTestId('history-lift-link').first().tap();
  await expect(app.getByTestId('lift-history').getByTestId('lift-set')).toHaveCount(1);
  await opened(app);
  allFromSavedCopy(files, ['WorkoutScreen', 'ExerciseHistory', 'FinishScreen', 'HistoryScreen', 'HistoryDetail']);
});

test('@matrix offline after one visit to Today: Quick, Plan, a plan, Run, You, Gyms, a gym and Badges all open', async ({ page, context }) => {
  const { app, files } = await openedOnceThenOffline(page, context);

  await app.getByTestId('build-card').tap();
  await expect(app.getByRole('heading', { name: 'Quick workout' })).toBeVisible();
  await waitForTargets(app);
  await opened(app);
  await back(app, 'Today');

  await tab(app, 'Plan');
  await expect(title(app, 'Plan')).toBeVisible();
  await app.getByTestId('plan-five-day-split').tap();
  await expect(app.getByRole('button', { name: 'Use this plan' })).toBeVisible();
  await opened(app);
  await back(app, 'plans');
  await expect(title(app, 'Plan')).toBeVisible();

  await tab(app, 'Run');
  await expect(title(app, 'Run With Me')).toBeVisible();
  await expect(app.getByTestId('run-start')).toBeVisible();
  // Map tiles are another host's: the honest chip, never a blank map.
  await expect(app.getByTestId('map-offline')).toHaveText(/Map offline/);

  await tab(app, 'You');
  await expect(title(app, 'You')).toBeVisible();
  await app.getByTestId('settings-gyms').tap();
  await expect(title(app, 'Gyms')).toBeVisible();
  await app.locator('[data-testid^="gyms-row-"]').tap();
  await expect(app.getByTestId('equipment-weights')).toBeVisible();
  await opened(app);
  await back(app, 'Gyms');
  await back(app, 'You');
  await expect(title(app, 'You')).toBeVisible();
  await app.getByTestId('settings-badges').tap();
  await expect(app.getByTestId('badges-grid')).toBeVisible();
  await opened(app);
  allFromSavedCopy(files, ['QuickScreen', 'RunScreen', 'SettingsScreen', 'GymsScreen', 'GymDetail', 'BadgesScreen']);
});
