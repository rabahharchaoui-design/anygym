// PLAN 5.2: XP and level for screens, read live from the stored history (db/xp.ts). Imported only by
// lazy screens (the finish screen, You), so the XP code stays out of the first download. A failed
// read is the hook's `error`: the screen leaves XP out and everything else stands.
import { totalXp, workoutXp, type Namer } from '../db/xp';
import { useLive } from './useLive';

export type { WorkoutXp } from '../db/xp';

/** What this finished workout earned and the total around it (null: it earned nothing). */
// eslint-disable-next-line react-hooks/exhaustive-deps
export const useWorkoutXp = (sessionId: string, namer: Namer) => useLive(() => workoutXp(sessionId, namer), [sessionId]);

/** All XP so far (You). */
// eslint-disable-next-line react-hooks/exhaustive-deps
export const useTotalXp = (namer: Namer) => useLive(() => totalXp(namer), [], { key: 'you.xp' });
