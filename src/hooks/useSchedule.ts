import { useLive } from './useLive';
import { useNow } from './useNow';
import { usePlanRegistry } from './usePlanRegistry';
import { dismissWeeklySchedule, readSchedule, saveFixedWeekdays, saveWeeklySchedule } from '../db/schedule';

// Issue 17: Try again fills the plan registry in memory and writes nothing, so this live query
// would keep the empty read until the 30s clock. Today then shows Day 1 and Plan drops "Next".
// The plans are registered before the status turns ready, so a read on that change sees them.
const REFRESH_MS = 30_000;

export function useSchedule(enabled: boolean) {
  const now = useNow(30_000);
  const registry = usePlanRegistry();
  // PLAN PERF1: kept for Today and Plan drawn again (read again quietly after REFRESH_MS: it names days).
  const live = useLive(() => (enabled ? readSchedule(now) : Promise.resolve(null)), [enabled, now, registry.state, registry.missing], enabled ? { key: `schedule|${registry.state}|${registry.missing}`, refreshAfterMs: REFRESH_MS } : undefined);
  return { ...live, dismiss: (week: string) => dismissWeeklySchedule(week), save: (days: Parameters<typeof saveWeeklySchedule>[0]) => saveWeeklySchedule(days), saveFixed: (days: Parameters<typeof saveFixedWeekdays>[0]) => saveFixedWeekdays(days) };
}
