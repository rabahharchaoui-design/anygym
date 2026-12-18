// The saved profile (units, intake answers, name, coach and Quick choices), live. PLAN PERF1: one
// read shared by Today, Plan and You, kept for a screen drawn again (db/warmLive.ts).
import { getProfile } from '../db/intake';
import { useLive, type Live } from './useLive';

export function useProfile(): Live<Awaited<ReturnType<typeof getProfile>>> {
  return useLive(() => getProfile(), [], { key: 'profile' });
}
