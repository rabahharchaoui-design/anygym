// The plan reveal for sore knees (SPEC 14, 15): with no gear and 4 days or more no plan can be built, and the
// one shipped plan that fits holds a walking lunge. It was then empty ("No home plan yet"); now that plan is
// made around the knees, says so, and is saved as a plan of its own. A gap never blames gear the gym has.
import { expect, test, type Locator } from './fixtures';
import { drafted, FULL_KIT } from './helpers/intakeFunnel';
import { largestTextExact } from './helpers/largeText';
import { checkLayout, simulateSafeAreas } from './helpers/layout';
import { dbAll } from './workout-helpers';

test.use({ intake: 'fresh' });
test.beforeEach(async ({ page }) => simulateSafeAreas(page));

const ANSWERS = { goal: 'muscle', goals: ['muscle'], units: { weight: 'lb', distance: 'mi', measure: 'in', body: 'male' }, experience: '1_2y', minutes: 45, easyOn: ['knees'] };
const HOME = { ...ANSWERS, place: 'home', equipmentFor: 'home', equipment: [], days: 5 };

test('home with nothing, 5 days, sore knees: a plan with no lunge, said plainly, and saved @matrix', async ({ page }) => {
  await drafted(page, 'reveal', HOME);
  await expect(page.getByTestId('reveal-plan-name')).toHaveText('No Equipment 3 Day, easy on knees');
  await expect(page.getByTestId('reveal-summary')).toContainText(/Closest: 3 days, about \d+ min\. 1 move changed: you asked to go easy on your knees\./);
  await page.getByTestId('reveal-why').locator('summary').tap();
  await expect(page.getByTestId('reveal-reason')).toContainText('Bodyweight Walking Lunge is now Bodyweight Squat.');
  await expect(page.getByTestId('reveal-warning')).toContainText('3 days a week. You asked for 5 days.');
  await expect(page.getByTestId('reveal-failure')).toHaveCount(0);
  await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
  await largestTextExact(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the largest text never scrolls sideways').toBe(true);

  await page.getByTestId('reveal-cta').locator('button').tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  const saved = await dbAll<{ id: string; source: string; definition: unknown }>(page, 'plans');
  const mine = saved.filter((p) => p.source === 'generated');
  expect(mine).toHaveLength(1);
  expect(JSON.stringify(mine[0]!.definition)).not.toContain('Bodyweight_Walking_Lunge');
  expect((await dbAll<{ planId: string }>(page, 'planState'))[0]!.planId).toBe(mine[0]!.id);
  // It is there after a reload like any plan.
  await page.reload();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
});

test('an exercise never wanted goes too, with its own reason @matrix', async ({ page }) => {
  await drafted(page, 'reveal', { ...HOME, never: ['Pushups'] });
  await expect(page.getByTestId('reveal-plan-name')).toHaveText('No Equipment 3 Day, easy on knees');
  await expect(page.getByTestId('reveal-summary')).toContainText('1 move changed: you asked to go easy on your knees. 1 move changed: you asked never to see it.');
  await expect(page.getByTestId('reveal-warning')).not.toContainText('xercises to avoid');
  await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
  await largestTextExact(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the largest text never scrolls sideways').toBe(true);
  await page.getByTestId('reveal-cta').locator('button').tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  const mine = (await dbAll<{ source: string; definition: unknown }>(page, 'plans')).filter((p) => p.source === 'generated');
  expect(mine).toHaveLength(1);
  expect(JSON.stringify(mine[0]!.definition)).not.toContain('"Pushups"');
});

test('never moves a day cannot do without stay, each named with its day', async ({ page }) => {
  await drafted(page, 'reveal', { ...HOME, never: ['Bodyweight_Squat', 'elbow-plank'] });
  const said = page.getByTestId('reveal-summary');
  await expect(said).toContainText('You asked never to see Bodyweight Squat; it stays on Day 1 because nothing else fits there.');
  await expect(said).toContainText('You asked never to see Elbow Plank: left out on Day 1, stays on Day 2 because nothing else fits there.');
  await expect(said).not.toContainText('left out: you asked never');
  await page.getByTestId('reveal-why').locator('summary').tap();
  await expect(page.getByTestId('reveal-reason')).toContainText('Nothing here stands in for Bodyweight Walking Lunge.');
  await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
  await page.getByTestId('reveal-cta').locator('button').tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  const mine = (await dbAll<{ source: string; definition: { days: Array<{ blocks: unknown[] }> } }>(page, 'plans')).filter((p) => p.source === 'generated');
  for (const d of mine[0]!.definition.days) expect(d.blocks.length).toBeGreaterThanOrEqual(3);
});

test('a second plan of the same name shows its number on the reveal, as it is saved', async ({ page }) => {
  const name = page.getByTestId('reveal-plan-name');
  const again = async (answers: Record<string, unknown>) => {
    await page.evaluate((a) => localStorage.setItem('anygym.intakeDraft', JSON.stringify({ step: 'reveal', answers: a })), answers);
    await page.goto('./#/welcome');
    await page.reload();
  };
  const accept = async () => {
    await page.getByTestId('reveal-cta').locator('button').tap();
    await expect(page.getByTestId('day-card-title')).toBeVisible();
  };
  await drafted(page, 'reveal', HOME);
  await expect(name).toHaveText('No Equipment 3 Day, easy on knees');
  await accept();
  await again({ ...HOME, never: ['Pushups'] });
  await expect(name).toHaveText('No Equipment 3 Day, easy on knees 2');
  await accept();
  expect((await dbAll<{ name: string; source: string }>(page, 'plans')).filter((p) => p.source === 'generated').map((p) => p.name).sort()).toEqual(['No Equipment 3 Day, easy on knees', 'No Equipment 3 Day, easy on knees 2']);
  // The same answers again: the plan it already is, under the name it has.
  await again({ ...HOME, never: ['Pushups'] });
  await expect(name).toHaveText('No Equipment 3 Day, easy on knees 2');
});

test('the longest name takes two lines at most, on the reveal and on the Plan tab @matrix', async ({ page }) => {
  const lines = (at: Locator) => at.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; });
  const answers = { ...HOME, easyOn: ['knees', 'wrists'] };
  await drafted(page, 'reveal', answers);
  await expect(page.getByTestId('reveal-plan-name')).toHaveText('No Equipment 3 Day, easy on knees and wrists');
  expect(await lines(page.getByTestId('reveal-plan-name'))).toBeLessThanOrEqual(2);
  await page.getByTestId('reveal-cta').locator('button').tap();
  await expect(page.getByTestId('day-card-title')).toBeVisible();
  const [mine] = (await dbAll<{ id: string; source: string }>(page, 'plans')).filter((p) => p.source === 'generated');
  await page.goto(`./#/plans/${mine!.id}`);
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText('No Equipment 3 Day, easy on knees and wrists');
  expect(await lines(title), 'the Plan tab heading').toBeLessThanOrEqual(2);
});

test('a full gym with sore knees is told about the knees, not about gear', async ({ page }) => {
  await drafted(page, 'reveal', { ...ANSWERS, place: 'full', equipmentFor: 'full', equipment: FULL_KIT, days: 4, minutes: 45 });
  await expect(page.getByTestId('reveal-warning')).toContainText('No lunges or leg extensions: you asked to go easy on your knees.');
  await expect(page.getByTestId('reveal-card')).not.toContainText("gear you don't have");
});

test('a focus pick the sore shoulders leave out says the shoulders, on its row and in the line; gear stays gear @matrix', async ({ page }) => {
  await drafted(page, 'reveal', { ...HOME, days: 3, easyOn: ['shoulders'], focusPicks: ['front_delts', 'biceps', 'abs'] });
  await expect(page.getByTestId('focus-line-front_delts')).toHaveText(/Front shoulders\s*no exercise\s*Easy on your shoulders/);
  await expect(page.getByTestId('focus-fit')).toContainText('Front shoulders gets no exercise of its own: you asked to go easy on your shoulders.');
  await expect(page.getByTestId('focus-fit')).toContainText('Biceps needs equipment you do not have here.');
  await expect(page.getByTestId('reveal-card')).not.toContainText(/Front shoulders (needs|has no)|No exercises for front shoulders/);
  await checkLayout(page, { primary: page.getByTestId('reveal-cta').locator('button') });
});

test('a full gym, front shoulders, sore shoulders: the same, never "no exercises yet"', async ({ page }) => {
  await drafted(page, 'reveal', { ...ANSWERS, place: 'full', equipmentFor: 'full', equipment: FULL_KIT, days: 3, easyOn: ['shoulders'], focusPicks: ['front_delts', 'abs'] });
  await expect(page.getByTestId('focus-line-front_delts')).toContainText('Easy on your shoulders');
  await expect(page.getByTestId('focus-fit')).toContainText('Front shoulders gets no exercise of its own: you asked to go easy on your shoulders.');
  await expect(page.getByTestId('reveal-card')).not.toContainText('yet');
});
