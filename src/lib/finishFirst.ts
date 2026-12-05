// PLAN R6 (4): the one sentence for an action that waits for a workout or a run to end (Settings'
// restore, Today's "Update ready"), naming the one in the way. A workout is named first when both are.
import type { Activity } from './pwaUpdate';

export function finishFirst(activity: Activity, then: 'update' | 'restore'): string | null {
  if (activity.workout) return `Finish your workout first, then ${then}.`;
  if (activity.run) return `Finish your run first, then ${then}.`;
  return null;
}
