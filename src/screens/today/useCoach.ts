// The coach on Today (PLAN 3.8, SPEC 15): one live read of the logged workouts and the coach's
// rows, the engine's single recommendation, and Auto level up applied once when it is on.
import { useEffect, useMemo, useRef } from 'react';
import { scheduleStyleOf } from '../../lib/plan/schedule';
import { useLive } from '../../hooks/useLive';
import { coachData, weekdaysOf, type CoachData } from '../../db/coachData';
import { applyChanges, resolveOutcomes } from '../../db/coach';
import { planById } from '../../data/plans';
import { coachDay, coachToday, currentEstimate, freshBands, freshNames, learnedScale, newOutcomes, weeklyRate, type CoachToday, type FreshBand } from '../../lib/coach';
import type { Region } from '../../lib/bodyArt';
import type { CoachLiftRow } from '../../db/coachTypes';

export type CoachView = {
  /** The first read landed (or failed: then the coach stays quiet, Today still works). */
  ready: boolean;
  today: CoachToday | null;
  data: CoachData | undefined;
  /** Fresh muscles: regions by band, only from logged sets; empty without any. */
  fresh: Partial<Record<Region, FreshBand>>;
  /** The same muscles in words, each named the way the exercise that worked it names it (PLAN 4.6a 5). */
  freshNamed: ReadonlyArray<{ name: string; band: FreshBand }>;
  /** PLAN 3.5g: logged lately, muscles not confirmed (named under the map, never drawn on it). */
  unmapped: readonly string[];
  /** PLAN R1 (4): sure muscles logged lately that have no shape on the map, by their own names. */
  unshaped: readonly string[];
  /** PLAN 3.5g: the coach has (or had today) a card: Today shows no backup reminder. */
  busy: boolean;
};

const NO_NAMES: readonly string[] = [];

const NONE: Partial<Record<Region, FreshBand>> = {};
const NO_FRESH: ReadonlyArray<{ name: string; band: FreshBand }> = [];

/** What the engine learned for each lift (stored on its row when a change lands). Internal only. */
export function learnedOf(data: CoachData, now: number): Record<string, CoachLiftRow['learned']> {
  const out: Record<string, CoachLiftRow['learned']> = {};
  for (const l of data.lifts) {
    const unit = l.setup?.unit ?? 'lb';
    out[l.key] = { estimate: currentEstimate(l.sessions, unit), rate: weeklyRate(l.sessions, unit, now), scale: learnedScale(l, data.changes), at: now };
  }
  return out;
}

export function useCoach(enabled: boolean): CoachView {
  // PLAN PERF1: kept for Today drawn again; read again quietly after a minute (it reads the clock).
  const live = useLive(() => (enabled ? coachData(Date.now()) : Promise.resolve(undefined)), [enabled], enabled ? { key: 'today.coach', refreshAfterMs: 60_000 } : undefined);
  const data = live.data;
  const today = useMemo(() => {
    if (!data) return null;
    const plan = planById(data.planState?.planId);
    return coachToday({
      now: data.now,
      lifts: data.lifts,
      dates: data.dates,
      changes: data.changes,
      closed: data.closed,
      autoLevelUp: data.profile?.coach?.autoLevelUp === true,
      activeWorkout: data.active,
      ...(plan ? { plan: { scheduleStyle: scheduleStyleOf(data.profile?.intake), daysPerWeek: plan.daysPerWeek, weekdays: weekdaysOf(data.profile, data.now) } } : {}),
      ...(data.recovery ? { recovery: data.recovery } : {}),
      ...(data.kept ? { kept: data.kept } : {}),
    });
  }, [data]);
  const fresh = useMemo(() => (data ? freshBands(data.fresh, data.now) : NONE), [data]);
  const freshNamed = useMemo(() => (data ? freshNames(data.fresh, data.now) : NO_FRESH), [data]);

  // Codex 3.8 #3: each raise's outcome is judged once and stored, as soon as it can be.
  useEffect(() => {
    if (!data) return;
    const list = newOutcomes(data.lifts, data.changes);
    if (list.length) resolveOutcomes(list).catch(() => undefined);
  }, [data]);

  // Auto level up (SPEC 15): last week's earned raises, applied once, on their own.
  const applying = useRef<string | null>(null);
  const auto = today?.autoApply ?? null;
  useEffect(() => {
    if (!auto || !data || applying.current === auto.cardId) return;
    applying.current = auto.cardId;
    const now = Date.now();
    applyChanges(auto.cardId, auto.weekKey, auto.earned.map((c) => ({ ...c, source: 'auto' as const })), undefined, now, learnedOf(data, now)).catch(() => {
      applying.current = null;
    });
  }, [auto, data]);

  const busy = !live.error && !!data && coachDay(!!today?.card, data.answeredAt, data.now);
  // The read asked for has landed (round 3): while the database opens, the live query still holds the
  // "nothing yet" of before, and Today must not draw without the coach and let its card come in after
  // the day card (an entrance that waits on script animation frames, and a shift of the page).
  const landed = live.ready && (data !== undefined || !!live.error);
  return { ready: !enabled || landed, today: live.error ? null : today, data, fresh: live.error ? NONE : fresh, freshNamed: live.error ? NO_FRESH : freshNamed, unmapped: live.error ? NO_NAMES : (data?.unmapped ?? NO_NAMES), unshaped: live.error ? NO_NAMES : (data?.unshaped ?? NO_NAMES), busy };
}
