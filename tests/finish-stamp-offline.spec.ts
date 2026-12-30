// The city stamp on the finish screen with no signal: a workout opened online saves the stamp's picture
// for offline (hooks/useWarmStampArt.ts), as it does the badge art, so a finish in a new town draws it.
// When the phone does not have it, the words stand alone, and it is drawn once the signal is back.
import { expect, test, type Page } from './fixtures';
import { offlineReady } from './helpers/offline';
import { dbAll, dbPut, pagePast, watchErrors } from './workout-helpers';

test.use({ serviceWorkers: 'allow', reducedMotion: 'reduce' });
test.beforeEach(() => test.skip(!['iPhone 15', 'iPhone SE'].includes(test.info().project.name), 'iPhone 15 and iPhone SE'));
test.setTimeout(90_000);

const SQUAT = 'barbell-back-squat';
const LIVE = 'stamp-live';

/** A workout still going, one set logged, at a gym in a town never trained in; opened online. */
async function openInNewTown(page: Page) {
  await page.goto('./');
  await expect.poll(async () => (await dbAll(page, 'gyms')).length).toBeGreaterThan(0);
  const gym = (await dbAll<{ id: string; isActive: boolean }>(page, 'gyms')).find((g) => g.isActive)!;
  await dbPut(page, {
    gyms: [{ ...gym, isActive: false }, { ...gym, id: 'stamp-osaka', name: 'Hotel gym', city: 'Osaka', isActive: true }],
    sessions: [{ id: LIVE, gymId: 'stamp-osaka', startedAt: Date.now() - 1_800_000, imported: false, exerciseIds: [SQUAT] }],
    sets: [{ id: 'stamp-set', sessionId: LIVE, exerciseId: SQUAT, order: 0, kind: 'work', uncertain: false, reps: 5, load: { kind: 'barbell', unit: 'lb', total: 135, barWeight: 45, perSide: [45] } }],
  });
  await offlineReady(page);
  await page.goto(`./#/workout/${LIVE}`);
  await expect(page.getByTestId('workout-title')).toBeVisible();
}

const keptArt = (page: Page) =>
  page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) if (/-art$/.test(name)) for (const r of await (await caches.open(name)).keys()) out.push(new URL(r.url).pathname.split('/').pop()!);
    return out;
  });
/** The badge art and the stamp are both in: nothing the workout saves ahead is still on its way. */
async function artSaved(page: Page) {
  await expect.poll(async () => (await keptArt(page)).filter((f) => /^badge-/.test(f)).length, { timeout: 30_000 }).toBeGreaterThanOrEqual(19);
  // Soft: the picture on the finish screen is what this is about, so that is checked too.
  await expect.configure({ soft: true }).poll(() => keptArt(page)).toContain('stamp-rounded-rect-ice.png');
}

async function finish(page: Page) {
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByTestId('finish-screen')).toHaveAttribute('data-phase', 'end');
  await expect(page.getByTestId('finish-stamp-city')).toHaveText('OSAKA');
}

const stampWidth = (page: Page) => page.getByTestId('finish-stamp').locator('img').evaluateAll((imgs) => imgs.map((i) => ((i as HTMLImageElement).complete ? (i as HTMLImageElement).naturalWidth : 0)));

test('opened online, finished offline in a new town: the stamp picture is drawn', async ({ page, context }) => {
  const errors = watchErrors(page);
  await openInNewTown(page);
  await artSaved(page);
  await context.setOffline(true);
  await finish(page);
  await expect.poll(() => stampWidth(page)).toEqual([2048]);
  expect(errors).toEqual([]);
});

test('a phone without the picture: the words alone offline, the stamp once the signal is back', async ({ page, context }) => {
  const errors = watchErrors(page);
  await openInNewTown(page);
  await artSaved(page);
  await context.setOffline(true);
  await page.evaluate(async () => {
    for (const name of await caches.keys()) if (/-art$/.test(name)) await caches.delete(name);
  });
  await finish(page);
  await expect(page.getByTestId('finish-badge').first().locator('[data-state="words"]')).toBeVisible();
  await expect(page.getByTestId('finish-stamp').locator('img')).toHaveCount(0);
  await expect(page.getByTestId('finish-stamp')).toContainText('First workout in Osaka');
  // The screen has settled (its XP wait is over): only the signal coming back can draw anything now.
  await pagePast(page, 1500);
  await context.setOffline(false);
  await expect.poll(() => stampWidth(page)).toEqual([2048]);
  await expect(page.getByTestId('finish-badge').first().locator('[data-state="art"] img')).toBeVisible();
  expect(errors).toEqual([]);
});
