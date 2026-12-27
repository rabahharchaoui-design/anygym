// Decision 8, round 2 (tester, Dec 24): the Plan tab lists every plan built from the person's answers,
// and two built from answers that differ only in minutes or experience share a name and days. Each
// row's second line adds what the app knows for sure: the estimated length of a day (the same estimate
// the reveal and the workout header show) and the day the plan was saved. No date on the row: none shown.
import { estimateDayMinutes, type Plan } from '../plans';

const DAY_MS = 86_400_000;

/** A read of the plan in use failed (SPEC 13.1): said as that, with Try again, never as "no plan". */
export const PLAN_READ_FAILED = 'Could not read your plan';

/** The list of saved plans could not be read (issue #49): said in its section, never a missing section. */
export const PLANS_LIST_FAILED = 'Could not read your saved plans';

/** "Made Dec 24" ("Made Nov 30, 2025" in another year), or null when the saved row has no real date. */
export function madeWords(createdAt: unknown, now = Date.now()): string | null {
  if (typeof createdAt !== 'number' || !Number.isFinite(createdAt) || createdAt <= 0 || createdAt > now + DAY_MS) return null;
  const d = new Date(createdAt);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return `Made ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })}`;
}

/** "About 52 min · Made Dec 24": a saved generated plan's extra words for its row. */
export function savedPlanDetail(plan: Plan, createdAt: unknown, now = Date.now()): string {
  const minutes = plan.days.map((d) => estimateDayMinutes(d));
  const avg = Math.round(minutes.reduce((x, y) => x + y, 0) / Math.max(1, minutes.length));
  return [avg > 0 ? `About ${avg} min` : null, madeWords(createdAt, now)].filter(Boolean).join(' · ');
}
