// The finish screen's reads (PLAN M18b): the saved workout, its unit and what it earned
// (db/finishEarned.ts, badges stored once), and the plan as Finish left it; plus the one claim that
// lets its celebration play once per workout, ever (db/celebrations.ts claimBig), and the next day pick.
import { claimBig } from '../db/celebrations';
import { workoutEarned, type MoreBadges } from '../db/finishEarned';
import { finishedDetail } from '../db/history';
import { getPlanState, setFinishNextDay } from '../db/planState';
import { db } from '../db/schema';
import type { Session } from '../db/types';
import { useLive } from './useLive';

/** `more` (PLAN 5.3): the finish screen's extra badge rules (db/gymBadges.ts), handed in from its own file. */
export function useFinishRead(sessionId: string, namer: (s: Session) => (exerciseId: string) => string, more?: MoreBadges) {
  const detail = useLive(async () => {
    const d = await finishedDetail(sessionId);
    if (!d) return { d: null, unit: 'lb' as const, earned: undefined };
    const gym = await db.gyms.get(d.session.gymId);
    const unit = gym?.unit ?? d.sets.find((s) => s.load)?.load?.unit ?? 'lb';
    return { d, unit, earned: await workoutEarned(sessionId, namer(d.session), unit, undefined, more) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);
  const planLive = useLive(() => getPlanState(), []);
  return { detail, planLive };
}

/** True only the first time this workout's celebration is asked for (a reload or a second visit: false). */
export const claimCelebration = (sessionId: string, id: string): Promise<boolean> => claimBig(sessionId, id);

/** Finish's next day, changed from the finish screen. */
export const pickFinishNextDay = (sessionId: string, dayIndex: number): Promise<unknown> => setFinishNextDay(sessionId, dayIndex);
