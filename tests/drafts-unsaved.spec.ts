// While what was typed is in no store on the phone, the workout says so and keeps saying it; once a
// write lands the notice goes by itself and the value is there after a reload (lib/draftUnsaved.ts).
import { expect, test, type Page } from './fixtures';
import { exerciseView, fillReps, navIdle, pagePast, quickWith, shotOn, squat } from './workout-helpers';

const PHONE = 'iPhone 15';
test.beforeEach(() => test.skip(test.info().project.name !== PHONE, `runs on ${PHONE}`));

const WORDS = 'What you typed is not saved yet. Keep AnyGym open and try Log set.';
const notice = (page: Page) => page.getByTestId('drafts-unsaved');

/** Refuses the drafts' writes in the page's stores until the test lets them through. */
async function refuseDrafts(page: Page, stores: { local: boolean; idb: boolean }) {
  await page.evaluate((refuse) => {
    const w = window as unknown as { __refuse?: typeof refuse };
    const first = !w.__refuse;
    w.__refuse = refuse;
    if (!first) return;
    const full = () => new DOMException('full', 'QuotaExceededError');
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'anygym-drafts' && w.__refuse!.local) throw full();
      return set.call(this, k, v);
    };
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (this: IDBObjectStore, ...a: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'kv' && (a[0] as { key?: string }).key === 'anygym-drafts' && w.__refuse!.idb) throw full();
      return put.apply(this, a);
    };
  }, stores);
}

const box = async (l: ReturnType<Page['getByTestId']>) => (await l.boundingBox())!;
/** Its place once the screen change that brought it is over: the same in readings 100 ms apart. */
async function restingY(page: Page, l: ReturnType<Page['getByTestId']>): Promise<number> {
  let y = NaN;
  await expect.poll(async () => {
    const was = y;
    await pagePast(page, 100);
    y = (await box(l)).y;
    return y === was;
  }).toBe(true);
  return y;
}

for (const [name, size] of [['iPhone 15', null], ['320 wide', { width: 320, height: 568 }]] as const) {
  test(`both stores refuse what was typed: the notice stays, then goes once it is stored (${name})`, async ({ page }) => {
    if (size) await page.setViewportSize(size);
    let view = await squat(page);
    const log = view.getByTestId('log-set');
    const logBefore = await restingY(page, log);
    await refuseDrafts(page, { local: true, idb: true });
    await view.getByTestId('weight-cell').first().tap();
    const picker = page.getByRole('dialog', { name: 'Pick the weight' });
    await picker.getByRole('button', { name: 'Add 45 lb plate to each side' }).tap();
    await picker.getByRole('button', { name: 'Done' }).tap();
    await expect(view.getByTestId('weight-cell').first()).toHaveText('275');
    await expect(notice(page)).toHaveText(WORDS);
    await expect(picker).toHaveCount(0);

    // Its own room: inside the screen, clear of Log set (which has not moved) and of the big weight.
    expect(await restingY(page, log)).toBeCloseTo(logBefore, 0);
    const n = await box(notice(page));
    const b = await box(log);
    expect(n.x).toBeGreaterThanOrEqual(0);
    expect(n.x + n.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(n.y + n.height).toBeLessThanOrEqual(b.y);
    const hero = await box(view.getByTestId('weight-hero'));
    expect(hero.y + hero.height).toBeLessThanOrEqual(n.y);
    await shotOn(page, 'drafts-unsaved', name.replace(' ', '-'), [PHONE]);

    // Longer than a toast lives, and across the day list: still there.
    await pagePast(page, 3500);
    await expect(notice(page)).toHaveText(WORDS);
    await page.getByRole('button', { name: 'Back to the list' }).tap();
    await expect(notice(page)).toHaveText('What you typed is not saved yet. Keep AnyGym open.');
    await navIdle(page);
    await page.getByTestId('row-barbell-back-squat').tap();
    await expect(notice(page)).toHaveText(WORDS);

    // Storage works again: nothing is tapped, the retry stores it and the notice goes.
    await refuseDrafts(page, { local: false, idb: false });
    await expect(notice(page)).toHaveCount(0, { timeout: 40_000 });

    // A new loss is told again.
    await navIdle(page);
    await refuseDrafts(page, { local: true, idb: true });
    view = exerciseView(page, 'barbell-back-squat');
    await fillReps(view, view.getByTestId('set-todo').first(), 12);
    await expect(notice(page)).toHaveText(WORDS);
    await refuseDrafts(page, { local: false, idb: false });
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(notice(page)).toHaveCount(0);

    await page.reload();
    view = exerciseView(page, 'barbell-back-squat');
    await expect(view.getByTestId('weight-cell').first()).toHaveText('275');
    await expect(view.getByTestId('reps-cell').first()).toHaveText('12');
    await expect(notice(page)).toHaveCount(0);
  });
}

test('Log set fails too, or has no weight yet: the short words; the screen reader line stays one element', async ({ page }) => {
  const SHORT = 'What you typed is not saved yet. Keep AnyGym open.';
  const view = await squat(page);
  const live = page.getByTestId('drafts-unsaved-live');
  await expect(live).toHaveText('');
  await live.evaluate((el) => void (el.dataset.same = 'yes'));
  await refuseDrafts(page, { local: true, idb: true });
  await fillReps(view, view.getByTestId('set-todo').first(), 12);
  await expect(notice(page)).toHaveText(WORDS);
  await expect(live).toHaveText(SHORT);

  // Log set needs the same store, so it fails and says so; "try Log set" would be a dead end.
  await view.getByTestId('log-set').tap();
  await expect(page.getByText('Could not save that set')).toBeVisible();
  await expect(notice(page)).toHaveText(SHORT);

  await page.getByRole('button', { name: 'Back to the list' }).tap();
  await expect(notice(page)).toHaveText(SHORT);
  await navIdle(page);
  await expect(live).toHaveAttribute('data-same', 'yes');
  await expect(page.getByRole('status').filter({ hasText: 'What you typed' })).toHaveCount(1);
});

test('no weight picked yet: Log set cannot help, so it is not named', async ({ page }) => {
  await page.goto('./');
  await quickWith(page, [['back squat', 'Barbell Back Squat']]);
  const view = exerciseView(page, 'barbell-back-squat');
  await expect(view.getByTestId('log-set')).toHaveAttribute('aria-disabled', 'true');
  await refuseDrafts(page, { local: true, idb: true });
  await fillReps(view, view.getByTestId('set-todo').first(), 12);
  await expect(notice(page)).toHaveText('What you typed is not saved yet. Keep AnyGym open.');
});
