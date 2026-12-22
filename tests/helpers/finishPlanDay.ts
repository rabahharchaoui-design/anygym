// PLAN FIT1 (round 2): a finish screen on a plan day, where the pinned bar also carries "Next up".
// A curated plan is used from Today (workout-helpers usePlan), its day is started from Today, sets are
// written for the first two loaded lifts of the day, and Finish is tapped (the fixture answers "Finish anyway"
// for the lifts left). Every badge is owned beforehand, except new-pr in the rich scene.
//   plain: no history: no PR, no level up (130 XP from 0), no streak.
//   rich: one earlier Quick workout with the same two lifts 20 lb lighter: 2 PRs, the new-pr badge,
//         and the level up (130 XP before, 360 after: level 2 starts at 150).
import { expect, type Page } from '../fixtures';
import { dbAll, dbPut, usePlan } from '../workout-helpers';
import { BADGE_IDS } from '../../src/lib/badges';

const bar = (total: number) => ({ kind: 'barbell', unit: 'lb', total, barWeight: 45, perSide: [] });
const DAY = 86_400_000;

export async function finishPlanDay(page: Page, rich: boolean): Promise<void> {
  await usePlan(page);
  const gymId = (await dbAll<{ id: string; isActive?: boolean }>(page, 'gyms')).find((g) => g.isActive)!.id;
  await page.getByRole('region', { name: "Today's plan day" }).getByRole('button', { name: 'Start', exact: true }).tap();
  await expect(page.getByTestId('workout-title')).toBeVisible();
  const open = (await dbAll<{ id: string; exerciseIds: string[]; endedAt?: number }>(page, 'sessions')).find((s) => s.endedAt === undefined)!;
  // The day opens with stretches; the first two loaded lifts are what gets logged.
  const lifts = open.exerciseIds.filter((id) => /barbell|dumbbell|machine|cable|smith/.test(id) && !/stretch/.test(id)).slice(0, 2);
  expect(lifts).toHaveLength(2);
  const now = Date.now();
  const sets: unknown[] = [];
  lifts.forEach((ex, e) => {
    for (let i = 0; i < 3; i++) sets.push({ id: `fit-day-${e}-${i}`, sessionId: open.id, exerciseId: ex, order: e * 3 + i, kind: 'work', uncertain: false, reps: 5, load: bar(155) });
  });
  const sessions: unknown[] = [];
  if (rich) {
    sessions.push({ id: 'fit-day-before', gymId, startedAt: now - 10 * DAY, endedAt: now - 10 * DAY + 48 * 60_000, imported: false, exerciseIds: lifts });
    lifts.forEach((ex, e) => {
      for (let i = 0; i < 3; i++) sets.push({ id: `fit-day-before-${e}-${i}`, sessionId: 'fit-day-before', exerciseId: ex, order: e * 3 + i, kind: 'work', uncertain: false, reps: 5, load: bar(135) });
    });
  }
  const owned = BADGE_IDS.filter((id) => !(rich && id === 'new-pr'));
  await dbPut(page, { sessions, sets, badges: owned.map((id) => ({ id, earnedAt: now - 20 * DAY, sessionId: 'fit-old' })) });
  await page.reload();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await expect(page.getByTestId('finish-screen')).toBeVisible();
  await expect(page.getByTestId('finish-next')).toBeVisible();
}
