import { readFileSync } from 'node:fs';
import { test, expect, type Page } from './fixtures';
import { dbAll, dbPut, navIdle } from './workout-helpers';

test.use({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });

const card = (page: Page) => page.getByTestId('deck-card');
const topId = async (page: Page) => (await card(page).getAttribute('data-exercise'))!;

// Hold a candidateReviews write transaction open. A second hold can be queued behind
// the app's first write, making the intermediate committed snapshot observable.
async function queueHold(page: Page, name: string) {
  await page.evaluate((key) => {
    const w = window as unknown as { holds: Record<string, { release: boolean; active: boolean }> };
    w.holds ??= {};
    const hold: { release: boolean; active: boolean } = w.holds[key] = { release: false, active: false };
    const open = indexedDB.open('anygym');
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('candidateReviews', 'readwrite');
      const store = tx.objectStore('candidateReviews');
      const loop = () => {
        const request = store.get('__hold__');
        request.onsuccess = () => {
          hold.active = true;
          if (!hold.release) loop();
        };
      };
      loop();
      tx.oncomplete = () => db.close();
    };
  }, name);
}
async function release(page: Page, name: string) {
  await page.evaluate((key) => { (window as unknown as { holds: Record<string, { release: boolean }> }).holds[key]!.release = true; }, name);
}
async function active(page: Page, name: string) {
  await expect.poll(() => page.evaluate((key) => (window as unknown as { holds: Record<string, { active: boolean }> }).holds[key]?.active, name)).toBe(true);
}

// audit-audit-screen-review-20261129.md finding 1. SPEC 9.4 and the no bad data rule:
// a decision already made must not return as undecided while an earlier save finishes.
test('candidate decisions stay decided while earlier saves settle @matrix', async ({ page }) => {
  test.fail(true, 'audit-audit-screen-review-20261129 finding 1');
  await page.goto('./#/review/new');
  await expect(page.getByTestId('candidate-review')).toHaveAttribute('data-view', /grid|deck|careful/);
  if (await page.getByTestId('candidate-review').getAttribute('data-view') === 'grid') await page.getByTestId('review-mode').tap();
  await expect(card(page)).toBeVisible();
  await navIdle(page);
  await queueHold(page, 'first');
  await active(page, 'first');
  try {
    const a = await topId(page);
    await page.getByTestId('candidate-approve').tap();
    await expect.poll(() => topId(page)).not.toBe(a);
    const b = await topId(page);
    // Queue this lock behind A's transaction, before B's queued save can start.
    await queueHold(page, 'second');
    await page.getByTestId('candidate-wrong').tap();
    await expect.poll(() => topId(page)).not.toBe(b);
    await release(page, 'first');
    await active(page, 'second');
    await expect(page.getByTestId('candidate-undo')).toContainText('Approved');
    await expect.poll(() => topId(page), { message: 'B must not reappear after A commits while B is still pending' }).not.toBe(b);
  } finally {
    await release(page, 'first');
    await release(page, 'second');
  }
});

// audit-audit-screen-review-20261129.md finding 2. SPEC 9.4 requires the owner
// to record Wrong muscles and export that verdict, including for the final exercise.
test('final core exercise can be marked wrong muscles and exported @matrix', async ({ page }) => {
  test.fail(true, 'audit-audit-screen-review-20261129 finding 2');
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (data: { files: File[] }) => {
      (window as unknown as { shared: string }).shared = await data.files[0]!.text();
    } });
  });
  const ids = (JSON.parse(readFileSync('data/catalog.json', 'utf8')) as { exercises: { id: string }[] }).exercises.map((e) => e.id);
  const last = ids[ids.length - 1]!;
  await page.goto('./#/review');
  await expect(card(page)).toBeVisible();
  const decisions = Object.fromEntries(ids.slice(0, -1).map((id) => [id, { verdict: 'approved', at: 1 }]));
  await dbPut(page, { kv: [{ key: 'review:v1', value: JSON.stringify({ decisions }), at: 1 }] });
  await page.reload();
  await expect(card(page)).toHaveAttribute('data-exercise', last);
  await navIdle(page);
  await page.getByTestId('review-wrong').tap();
  await expect(page.getByTestId('review-all-done')).toBeVisible();
  await expect(page.getByTestId('reason-wrong-muscles')).toBeVisible();
  await page.getByTestId('reason-wrong-muscles').tap();
  await expect.poll(async () => {
    const row = (await dbAll<{ key: string; value: string }>(page, 'kv')).find((r) => r.key === 'review:v1');
    return JSON.parse(row!.value).decisions[last].verdict;
  }).toBe('wrong-muscles');
  await page.getByRole('button', { name: 'Export review' }).tap();
  await expect.poll(() => page.evaluate(() => (window as unknown as { shared?: string }).shared)).toBeTruthy();
  const exported = JSON.parse(await page.evaluate(() => (window as unknown as { shared: string }).shared));
  expect(exported.decisions[last].verdict).toBe('wrong-muscles');
});
