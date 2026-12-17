// One saved gym, watched live (PLAN 7.2: the Equipment weights page). Screens read gyms through here.
import { db } from '../db/schema';
import { useLive } from './useLive';

export function useGymById(gymId: string) {
  return useLive(() => db.gyms.get(gymId), [gymId]);
}
