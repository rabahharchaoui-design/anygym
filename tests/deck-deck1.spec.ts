import { readFileSync } from 'node:fs';
import { expect, test, type Page } from './fixtures';
import { shotIn } from './helpers/auditShot';
import { isEvidenceRun } from './helpers/evidence';
import { card, hideTop, pastIntake, pickTarget, threeTaps } from './helpers/quick';
import { stillBox } from './helpers/touch';
import { watchErrors } from './workout-helpers';
import { EQUIPMENT_IDS } from '../src/db/types';

// PLAN DECK1 (Rabah, Dec 18): a pull day's curate deck at a full gym goes deep and never dead ends.
// The row slot offers at least the number reports/deck1-depth-after.md states (21 distinct moves at a
// full gym, 60 min), then "You have seen every option. Here they are again." and the skipped moves come
// back, least recently skipped first; a hidden one never does. A candidate move shows its own photo
// (/exc/<its id>/); a demo Rabah hid shows the honest "No demo for this one yet". Three taps still start.
// SHOTS_EVIDENCE=1: the screenshots go to reports/deck1/ (SHOTS_BEFORE=1: named before-*, from an s4-run build).

const ROW_DEPTH = 21;
const AGAIN = 'You have seen every option. Here they are again.';
const DIR = 'reports/deck1';
const BEFORE = process.env.SHOTS_BEFORE === '1';
const CANDIDATES = new Map((JSON.parse(readFileSync('data/catalog-candidates.json', 'utf8')) as { candidates: { id: string; name: string }[] }).candidates.map((c) => [c.name, c.id]));

const name = (page: Page) => page.getByTestId('deck-name');
const again = (page: Page) => page.getByTestId('deck-again');
const shot = async (page: Page, what: string) => {
  if (isEvidenceRun()) await shotIn(page, DIR, `${BEFORE ? 'before' : 'after'}-${what}`);
};

async function pullDeck(page: Page) {
  await pastIntake(page, [...EQUIPMENT_IDS]);
  await page.getByTestId('build-card').tap();
  await page.getByTestId('min-60').tap();
  await expect(page.getByTestId('min-60')).toHaveAttribute('aria-pressed', 'true');
  await pickTarget(page, 'pull');
  await expect.poll(() => card(page).evaluate((el) => el.getAnimations().length)).toBe(0);
}

/** One left (the Swap button flies the card as a swipe would), waiting until the card is replaced. */
async function left(page: Page): Promise<string> {
  const before = (await name(page).textContent()) ?? '';
  await page.getByTestId('deck-swap').tap();
  await expect.poll(async () => (await name(page).textContent()) ?? '').not.toBe(before);
  await stillBox(card(page));
  return (await name(page).textContent()) ?? '';
}

/** Keeps cards until the top card's name matches. */
async function keepUntil(page: Page, re: RegExp) {
  for (let i = 0; i < 10 && !re.test((await name(page).textContent()) ?? ''); i++) {
    const before = (await name(page).textContent()) ?? '';
    await page.getByTestId('deck-keep').tap();
    await expect.poll(async () => (await name(page).textContent()) ?? '').not.toBe(before);
    await stillBox(card(page));
  }
  await expect(name(page)).toHaveText(re);
}

/** The demo image's source, or null when the card shows none. */
const demoSrc = (page: Page) => card(page).getByTestId('deck-demo').locator('img').first().getAttribute('src', { timeout: 3000 }).catch(() => null);

test.describe('DECK1: a deep pull day deck', () => {
  test('the row slot: at least the reported depth, a candidate shows its own photo, then the second pass brings skipped cards back', async ({ page }) => {
    test.setTimeout(180_000);
    const errors = watchErrors(page);
    await pullDeck(page);
    await expect(name(page)).toHaveText(/Row/);
    await shot(page, 'pull-deck');
    if (BEFORE) return;
    const seen = [(await name(page).textContent())!];
    let candidateShown = '';
    for (let i = 0; i < 60 && !(await again(page).isVisible()); i++) {
      const now = await left(page);
      seen.push(now);
      const id = CANDIDATES.get(now);
      if (id && !candidateShown) {
        await expect.poll(() => demoSrc(page)).toContain(`/exc/${id}/`);
        candidateShown = id;
        await shot(page, 'candidate-card');
      }
    }
    expect(new Set(seen).size, seen.join(' / ')).toBeGreaterThanOrEqual(ROW_DEPTH);
    expect(candidateShown, 'a candidate move came up in the row slot').not.toBe('');
    await expect(again(page)).toHaveText(AGAIN);
    await expect(page.getByTestId('deck-end')).toHaveCount(0);
    await shot(page, 'second-pass');
    // The least recently skipped comes back first: the slot's first card, then its second.
    expect(await left(page)).toBe(seen[0]);
    expect(await left(page)).toBe(seen[1]);
    expect(errors).toEqual([]);
  });

  test('a hidden move never comes back; a demo Rabah hid shows the honest state', async ({ page }) => {
    test.setTimeout(180_000);
    await pullDeck(page);
    await keepUntil(page, /Reverse Fly/);
    // The rear delt slot: Machine Seated Reverse Fly, Reverse Flyes, then the one with the hidden demo.
    let now = (await name(page).textContent())!;
    for (let i = 0; i < 8 && now !== 'Bent Over Dumbbell Rear Delt Raise With Head On Bench'; i++) now = await left(page);
    expect(now).toBe('Bent Over Dumbbell Rear Delt Raise With Head On Bench');
    await expect(card(page)).toContainText('No demo for this one yet');
    await expect(card(page).getByTestId('deck-demo')).toHaveCount(0);
    await shot(page, 'hidden-demo-card');
    if (BEFORE) return;
    // Hide it: it never comes back, through two whole passes of the slot.
    await hideTop(page);
    const hidden = now;
    const after: string[] = [];
    for (let i = 0; i < 14; i++) after.push(await left(page));
    expect(after).not.toContain(hidden);
    await expect(again(page)).toBeVisible();
  });

  test('three taps from Today still start a Quick workout', async ({ page }) => {
    await pastIntake(page, [...EQUIPMENT_IDS]);
    await threeTaps(page);
  });
});
