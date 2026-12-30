// Everything the workout screens read (PLAN 1.7c): the session, its sets, the gym, the day's
// entries in the workout's own order, load types, "Last time" and targets. No writes here.
import { profileFor } from '../../data/order';
import { useEffect, useMemo, useState } from 'react';
import { afterPaint } from '../../ui/afterPaint';
import { db } from '../../db/schema';
import type { BarId, Gym, JournalEntry, Load, Session, WorkoutSet } from '../../db/types';
import { setsOf } from '../../db/workouts';
import { committedOf, journalOf } from './rowLog';
import type { Committed } from '../../lib/setTable';
import { getPastSessions, lastSessionSets, workoutWins } from '../../db/history';
import type { SetRecord } from '../../lib/records';
import { pickBar, pickLoadType, pickNote, pickRest, pickRestOff } from '../../db/exerciseSettings';
import { planExercise } from '../../data/planExercises';
import { planById } from '../../data/plans';
import { dayIndexOf, estimateDayMinutes, type Plan, type PlanDay } from '../../lib/plans';
import { quickDayOf } from '../../lib/quick';
import { dayWorkout, doneCounts, quickEntry, repRangeOf, upNext, type DoneCounts, type WorkoutEntry } from '../../lib/planWorkout';
import { planRestFor, restDefaultOf, withRestDefault } from '../../lib/restDefault';
import { liveEntries, patternOf, swapOfRow } from '../../lib/swap';
import { swapRxOf } from './swapNumbers';
import { swapChoicesOf, type SwapChoices } from './swapChoices';
import { SWAP_DATA, candidateBarOf, candidateLoadOf, countsEachSide } from '../../data/patterns';
import { exerciseNameOf } from '../../data/importMatch';
import { onlyLoadKind } from '../../data/loadKinds';
import type { SessionSwap } from '../../db/types';
import { barForName, planItemLoadType } from '../../lib/loadTypeRule';
import { progress, type PastSession, type PastSet, type Progression } from '../../lib/progression';
import { liveRowAdjustments } from '../../lib/extraSets';
import { useLive } from '../../hooks/useLive';
import { barIdFor, loadSetupFor } from './exerciseLoad';
import { applyTrim, trimmedPlan } from '../../lib/timeBudget';
import { getProfile } from '../../db/intake';
import { goalsOf } from '../../lib/intake/funnel';
import { historyKeyFor } from '../../db/history';
import { cellWeight, loadAt, loggedPins, pickedWeight, sameHorns, sameResistance, testSetLoad, type LoadSetup, type WarmUp } from '../../lib/load';
import {
  KEEP_NUMBER,
  START_LIGHT,
  TEST_SET_REPS,
  autoWarmUps,
  coachRest,
  firstCompound,
  liftClass,
  liftKey,
  targetActive,
  weighted,
  weightWords,
  withTarget,
  wantsWarmUps,
  yourNumber,
  type CoachTarget,
} from '../../lib/coach';

export type Workout = {
  /** Every required read landed and none failed: logging and Finish may run. */
  ready: boolean;
  /** A required read failed (PLAN 1.7h): show LoadError, block logging and Finish. */
  error: unknown;
  /** Starts every required read again. */
  retry: () => void;
  session: Session | undefined;
  sessionReady: boolean;
  /** A read that worked says the workout is gone or finished (only then the screen goes home). */
  sessionMissing: boolean;
  /** Committed Log set writes of this workout, set id → submitted version (rowLog.ts). */
  committed: Committed;
  /** Log set writes that started and did not commit (the IndexedDB journal, PLAN 1.7i). */
  journal: readonly JournalEntry[];
  gym: Gym | undefined;
  plan: Plan | undefined;
  day: PlanDay | undefined;
  minutes: number | undefined;
  /** Logged sets (hidden ones, waiting for a delete, left out), logged order. */
  sets: WorkoutSet[];
  setsOfExercise: (id: string) => WorkoutSet[];
  /** The workout's exercises in order, each with its targets (sets include "+ Add set" rows). */
  entries: WorkoutEntry[];
  entryOf: (id: string) => WorkoutEntry | undefined;
  nameOf: (id: string) => string;
  loadTypeOf: (id: string) => Load['kind'] | undefined;
  barOf: (id: string) => ReturnType<typeof pickBar>;
  progressionOf: (id: string) => Progression | undefined;
  /** The last workout's sets of this exercise exactly as done (LAST TIME column), or null. */
  lastSetsOf: (id: string) => PastSet[] | null;
  /** TF1 A: the pins logged on this exercise's machine at this gym (earlier workouts here and this one). */
  pinsHereOf: (id: string) => ReadonlySet<number>;
  /** Rest after a set: the user's pick, else the plan's (or the 90 s default). */
  restOf: (id: string) => number;
  userRestOf: (id: string) => number | undefined;
  /** Rest timer Off for this exercise (PLAN 2.2d). */
  restOffOf: (id: string) => boolean;
  /** The rest time picked (or the plan's), also while the timer is off. */
  restTimeOf: (id: string) => number;
  noteOf: (id: string) => string | undefined;
  /** PLAN 3.4: the changed slot this row is doing now, if any. */
  swapOf: (id: string) => SessionSwap | undefined;
  /** PLAN 3.4: what the swap sheet offers for this row. */
  swapChoices: (id: string) => SwapChoices;
  /** Planned sets done per exercise (warm ups on a normal lift left out, planWorkout.doneCounts). */
  done: DoneCounts;
  /** The exercise to do next (the highlighted row), or null when every set is done. */
  nextId: string | null;
  isQuick: boolean;
  /**
   * PLAN 2.2e: the record a logged set set (the live PR badge), from every earlier workout of that
   * exercise. Undefined while the read runs or after it failed: no history read is no claim.
   */
  recordOf: (setId: string) => SetRecord | undefined;
  /** Bumps when "+ Add set" adds a row. */
  bump: () => void;
  /**
   * PLAN 3.8 (SPEC 15): the coach's warm ups for this exercise (the first big lift of the day, for
   * intermediate lifters and up, from its working weight), else none.
   */
  warmUpsOf: (id: string) => WarmUp[];
  /** 3.6z A15: how many warm up sets the coach adds today (the first big lift's), counted in `minutes`. */
  warmUpCount: number;
  /** PLAN 3.8: what this exercise can load at this gym (load.ts LoadSetup), for the coach's warm ups. */
  setupOf: (id: string) => LoadSetup | undefined;
};

const EMPTY: Committed = new Map();
const NO_JOURNAL: readonly JournalEntry[] = [];
const NO_RECORDS: ReadonlyMap<string, SetRecord> = new Map();

export function useWorkout(sessionId: string, hidden: ReadonlySet<string>): Workout {
  const session = useLive(() => db.sessions.get(sessionId), [sessionId]);
  // The sets and their submissions in one read, so pending rows are reconciled against exactly the
  // sets shown (PLAN 1.7h).
  const allSets = useLive(
    () =>
      db.transaction('r', db.sets, db.submissions, db.journal, db.tombstones, async () => ({
        sets: await setsOf(sessionId),
        committed: await committedOf(sessionId),
        journal: await journalOf(sessionId),
      })),
    [sessionId],
  );
  const gymId = session.data?.gymId;
  const gym = useLive(() => (gymId ? db.gyms.get(gymId) : Promise.resolve(undefined)), [gymId]);
  const settings = useLive(() => db.exerciseSettings.toArray(), []);
  // PLAN 3.8: the coach's targets per lift and the intake (experience, goal). A failed read leaves
  // the coach out (SPEC 6 as is); it never blocks logging.
  const coachRows = useLive(() => db.coachLifts.toArray(), []);
  const profile = useLive(() => getProfile(), []);
  const coachReady = (coachRows.ready || !!coachRows.error) && (profile.ready || !!profile.error);
  const targets = useMemo(() => new Map((coachRows.error ? [] : (coachRows.data ?? [])).filter((r) => r.target).map((r) => [r.key, r.target!] as [string, CoachTarget])), [coachRows.data, coachRows.error]);
  const intake = profile.error ? undefined : profile.data?.intake;
  const experience = intake?.experience;
  const goal = intake ? goalsOf(intake)[0] : undefined;
  const restDefault = restDefaultOf(profile.data?.restDefaultSec); // PLAN 7.2: You → Rest timer default
  const rxOf = useMemo(() => swapRxOf(intake ? { goals: goalsOf(intake), experience } : null), [intake, experience]);
  const [extraTick, setExtraTick] = useState(0);
  const exerciseIds = useMemo(() => session.data?.exerciseIds ?? [], [session.data?.exerciseIds]);

  const plan = planById(session.data?.planId);
  const dayIndex = plan ? dayIndexOf(plan, session.data?.dayId) : -1;
  const weekIndex = session.data?.weekIndex ?? 0;
  const day = plan && dayIndex >= 0 ? plan.days[dayIndex] : undefined;
  // PLAN 3.6: this workout's time budget trim, when it has one (the plan itself never changes).
  const trim = session.data?.trim;
  const planEntries = useMemo(() => (plan && dayIndex >= 0 ? dayWorkout(trimmedPlan(plan, dayIndex, trim, weekIndex), dayIndex, weekIndex) : []), [plan, dayIndex, weekIndex, trim]);
  const planEntryOf = useMemo(() => new Map(planEntries.map((e) => [e.exerciseId, e])), [planEntries]);
  const list = settings.data ?? [];

  // A swap candidate from the catalog has its catalog name (PLAN 3.4).
  const nameOf = (id: string) => planEntryOf.get(id)?.name ?? exerciseNameOf(id) ?? id;

  const loadTypeOf = (id: string): Load['kind'] | undefined => {
    // The user's own answer (asked once, or changed from the ⋯ menu) wins. Then the plan's unit
    // over the name: a "45 sec" hold is timed, "3 × 10" Plank is reps (loadTypeRule.ts). Then the
    // exercise list (name rule plus the hand written table). Unknown: asked once.
    const saved = gym.data ? pickLoadType(list, id, gym.data.id) : undefined;
    if (saved) return saved;
    const entry = planEntryOf.get(id);
    const fixed = planExercise(id)?.loadType ?? candidateLoadOf(id);
    const kind = entry ? planItemLoadType(entry.name, entry, fixed) : fixed;
    return kind && kind !== 'unknown' ? kind : onlyLoadKind(id); // one true answer: never asked (PLAN 3.7a)
  };
  // The bar picked here, else the exercise list's bar (Smith machine lifts), else the name rule.
  const barOf = (id: string) => (gym.data ? pickBar(list, id, gym.data.id) : undefined) ?? planExercise(id)?.bar ?? candidateBarOf(id);

  // The sets shown (a set being deleted is already gone): rows removed with a logged set stay removed
  // only while that set is (PLAN 2.2d round 2, lib/extraSets.ts rowAdjustments).
  const sets = (allSets.data?.sets ?? []).filter((s) => !hidden.has(s.id));
  const presentKey = sets.map((s) => s.id).join('|');
  const kindKey = sets.map((s) => s.kind).join('|');
  const swaps = session.data?.swaps;
  const entries = useMemo(
    () =>
      // Rows added or removed by hand (PLAN 2.2d) and changed slots (PLAN 3.4): one rule for every surface.
      liveEntries({
        planEntries,
        exerciseIds,
        make: (id, block) => quickEntry(id, nameOf(id), loadTypeOf(id), block, session.data?.suggestedRest?.[id], session.data?.targets?.[id], countsEachSide(id)),
        swaps,
        adjust: liveRowAdjustments(sessionId, new Set(presentKey ? presentKey.split('|') : [])),
        sets,
        nameOf,
        eachSideOf: countsEachSide,
        rxOf,
      }).map((e) => withRestDefault(e, restDefault)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [planEntries, exerciseIds, sessionId, extraTick, settings.data, gym.data, presentKey, kindKey, swaps, session.data?.suggestedRest, session.data?.targets, restDefault, rxOf],
  );
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.exerciseId, e])), [entries]);

  // Earlier workouts of each exercise whose load type is known (SPEC 6): working sets for "Last
  // time" and targets, and the last workout exactly as done for the LAST TIME column (PLAN 1.7c).
  const defaultBarOf = (id: string) => planExercise(id)?.bar ?? candidateBarOf(id) ?? barForName(nameOf(id));
  const historyKey = gymId
    ? exerciseIds.map((id) => `${id}:${loadTypeOf(id) ?? ''}:${barIdFor(nameOf(id), barOf(id)) === 'smith' ? 's' : ''}:${defaultBarOf(id)}`).join('|')
    : '';
  const history = useLive(async () => {
    const out = new Map<string, { past: PastSession[]; last: { date: number; sets: PastSet[] } | null }>();
    if (!gymId || !historyKey) return out;
    for (const pair of historyKey.split('|')) {
      const [id, kind, smith, defaultBar] = pair.split(':') as [string, Load['kind'] | '', string, BarId];
      if (!kind) continue;
      const opts = { smith: smith === 's', defaultBar };
      out.set(id, { past: await getPastSessions(id, gymId, kind, 6, opts), last: await lastSessionSets(id, gymId, kind, opts) });
    }
    return out;
  }, [historyKey, gymId]);

  // Live PR badges (PLAN 2.2e): recomputed from the database whenever a set commits, so a failed
  // Log never shows one and an edit, delete or Undo is reflected. Not required for logging.
  const wins = useLive(() => workoutWins(sessionId, (id) => planEntryOf.get(id)?.name ?? exerciseNameOf(id) ?? id), [sessionId]);
  // Applied after the check's frame has painted (critic B6): the badge never stalls the check.
  const [recordMap, setRecordMap] = useState<ReadonlyMap<string, SetRecord>>(NO_RECORDS);
  useEffect(() => {
    const next = new Map((wins.error ? [] : (wins.data?.records ?? [])).map((r) => [r.setId, r]));
    return afterPaint(() => setRecordMap(next));
  }, [wins.data, wins.error]);

  const setupOf = (id: string): LoadSetup | undefined => {
    const kind = loadTypeOf(id);
    return kind && gym.data ? { unit: gym.data.unit, ...loadSetupFor(gym.data, kind, id, nameOf(id), barOf(id)) } : undefined;
  };

  const progressionOf = (id: string): Progression | undefined => {
    const kind = loadTypeOf(id);
    const past = history.data?.get(id)?.past;
    if (!kind || !past || !gym.data || !coachReady) return undefined;
    const entry = entryMap.get(id);
    const setup = setupOf(id)!;
    const range = entry && kind !== 'timed' ? repRangeOf(entry) : null;
    const prescription = entry?.prescription && kind !== 'timed' ? entry.prescription : undefined;
    const p = progress({
      exerciseId: id,
      loadKind: kind,
      unit: gym.data.unit,
      gym: loadSetupFor(gym.data, kind, id, nameOf(id), barOf(id)),
      repRange: range,
      history: past,
      ...(prescription ? { prescription } : {}),
      // A plan day's finisher is cardio by type; any other cardio move is marked in the catalog.
      cardio: !!entry?.finisher || profileFor(id).role === 'cardio',
    });
    // PLAN 3.8 (SPEC 15): a coach decision for this lift wins over SPEC 6's Next, with its reason.
    const smith = kind === 'barbell' && barIdFor(nameOf(id), barOf(id)) === 'smith';
    const t = targets.get(liftKey(id, kind, historyKeyFor(kind, gym.data.id, smith), smith));
    // PLAN 3.6h2: a target made from sets counted on another number of machine sides waits.
    if (targetActive(t, past[0]?.date, Date.now(), gym.data.unit, kind) && (past[0]?.sets ?? []).every((x) => sameHorns(x.load, setup))) {
      const load = loadAt(kind, t.value, setup, t.added ?? 0);
      if (load) return withTarget(p, t, load, range, prescription);
    }
    // First timers (SPEC 15): no fake number. A light test set first, then the number from it.
    if (p.next.kind === 'first_time' && experience === 'new' && weighted(kind)) return startLight(p, id, kind, setup, entry, range);
    return p;
  };

  /** SPEC 15 starting weights: "Start light: 10 easy reps, then we'll set your number". */
  const startLight = (p: Progression, id: string, kind: Load['kind'], setup: LoadSetup, entry: WorkoutEntry | undefined, range: [number, number] | null): Progression => {
    const rows = entry?.sets ?? 3;
    const low = range?.[0] ?? 8;
    const test = sets.find((s): s is WorkoutSet & { load: Load; reps: number } => s.exerciseId === id && s.kind === 'work' && !!s.load && s.load.kind === kind && !!s.reps);
    if (!test) return { ...p, next: { ...p.next, reason: START_LIGHT }, perSet: Array.from({ length: rows }, (_, i) => ({ target: { load: null, reps: i === 0 ? TEST_SET_REPS : low } })) };
    // The whole resistance counts, a stack's add-on included (PLAN 3.6w): the load keeps it.
    const load = testSetLoad(kind, test.load, test.reps, low, setup);
    if (!load) return p;
    const reason = sameResistance(load, test.load) ? KEEP_NUMBER : yourNumber(weightWords(kind, cellWeight(load)!, setup.unit));
    return {
      lastTime: null,
      next: { load, reps: range ?? low, reason, kind: 'first_time' },
      perSet: Array.from({ length: rows }, (_, i) => ({ target: i === 0 ? { load: test.load, reps: test.reps } : { load, reps: low } })),
    };
  };

  // PLAN 3.8 (SPEC 15): the first big lift of the day gets warm ups, for intermediate lifters and up.
  const classOf = (id: string) => liftClass(patternOf(SWAP_DATA, id));
  const firstBig = wantsWarmUps(experience) ? firstCompound(entries, classOf, loadTypeOf) : null;
  const warmUpsOf = (id: string): WarmUp[] => {
    if (id !== firstBig) return [];
    const p = progressionOf(id);
    const kind = loadTypeOf(id);
    const setup = setupOf(id);
    if (!p?.next.load || !kind || !setup) return [];
    return autoWarmUps(experience, kind, pickedWeight(p.next.load), setup);
  };

  /** 3.6z A15: the coach's warm up sets, in the plan day's time estimate and its time budget. */
  const warmUpCount = firstBig ? warmUpsOf(firstBig).length : 0;

  // Working sets only: a warm up on a normal lift leaves its planned rows to do (PLAN 1.7j).
  const done = doneCounts(entries, sets);

  // Rest timer Off (PLAN 2.2d) is a user rest of none: logging a set starts no countdown.
  const restOffOf = (id: string) => pickRestOff(list, id);
  const userRestOf = (id: string) => (restOffOf(id) ? 0 : pickRest(list, id));
  // PLAN 3.8 (SPEC 15), 7.2: the plan's stated rest, else the coach's for the goal and lift, else the default (lib/restDefault.ts).
  const planRestOf = (id: string) => planRestFor(entryMap.get(id), coachRest(goal, classOf(id)));
  const restOf = (id: string) => userRestOf(id) ?? planRestOf(id) ?? restDefault;
  /** The rest time to show and edit (kept while the timer is off). */
  const restTimeOf = (id: string) => pickRest(list, id) ?? planRestOf(id) ?? restDefault;

  // PLAN SWAP1: a swapped-in move's own reps or hold and rest (swapNumbers.ts); what Replace offers (swapChoices.ts).
  const swapChoices = (id: string): SwapChoices =>
    swapChoicesOf(id, {
      swaps, exerciseIds, kit: gym.data, workout: session.data?.id, easyOn: intake?.easyOn, never: intake?.never, rxOf, entryOf: (x) => entryMap.get(x), nameOf, loadTypeOf,
      alwaysOf: (slot) => (session.data?.planId ? list.find((x) => x.exerciseId === slot && x.alwaysUse?.[session.data!.planId!])?.alwaysUse?.[session.data.planId] : undefined),
      slotEntryOf: (slot) => planEntryOf.get(slot) ?? (session.data?.targets?.[slot] ? quickEntry(slot, nameOf(slot), loadTypeOf(slot), 0, undefined, session.data.targets[slot]) : undefined),
    });

  const error = session.error ?? allSets.error ?? gym.error ?? settings.error ?? history.error ?? null;
  const retry = () => {
    for (const q of [session, allSets, gym, settings, history]) if (q.error) q.retry();
  };

  return {
    ready: !error && !!(session.data && gym.data && allSets.ready && settings.ready && history.ready && coachReady),
    error,
    retry,
    session: session.data,
    sessionReady: session.ready,
    sessionMissing: session.ready && !session.error && (!session.data || session.data.endedAt !== undefined),
    committed: allSets.data?.committed ?? EMPTY,
    journal: allSets.data?.journal ?? NO_JOURNAL,
    gym: gym.data,
    plan,
    day,
    // PLAN 3.5a: a built Quick workout shows the same estimate its concept card showed (one estimator).
    minutes: day
      ? estimateDayMinutes(applyTrim(day, trim, weekIndex), weekIndex, warmUpCount)
      : session.data?.targets
        ? estimateDayMinutes(quickDayOf(entries.map((e) => ({ id: e.exerciseId, name: e.name, sets: e.sets, restSec: e.restSec, ...(e.reps !== undefined ? { reps: e.reps } : {}), ...(e.seconds !== undefined ? { seconds: e.seconds } : {}), ...(e.kind === 'pair' ? { group: e.block } : {}) }))))
        : undefined,
    sets,
    setsOfExercise: (id) => sets.filter((s) => s.exerciseId === id),
    entries,
    entryOf: (id) => entryMap.get(id),
    nameOf,
    loadTypeOf,
    barOf,
    progressionOf,
    lastSetsOf: (id) => history.data?.get(id)?.last?.sets ?? null,
    pinsHereOf: (id) => {
      // Stack history is kept per gym (historyKeyFor), so earlier workouts here are this gym's own;
      // this workout's sets count where they were lifted (a set's gymId after a move, PLAN 3.9).
      const h = history.data?.get(id);
      const here = sets.filter((x) => x.exerciseId === id && (x.gymId ?? gymId) === gymId).map((x) => x.load);
      const past = [...(h?.past ?? []).flatMap((p) => p.sets.map((x) => x.load)), ...(h?.last?.sets ?? []).map((x) => x.load)];
      return loggedPins([...here, ...past], gym.data?.unit ?? 'lb');
    },
    restOf,
    userRestOf,
    restOffOf,
    restTimeOf,
    noteOf: (id) => pickNote(list, id),
    swapOf: (id) => swapOfRow(swaps, id),
    swapChoices,
    done,
    nextId: upNext(entries, done, sets[sets.length - 1]?.exerciseId),
    isQuick: !plan,
    recordOf: (setId) => recordMap.get(setId),
    bump: () => setExtraTick((t) => t + 1),
    warmUpsOf,
    warmUpCount,
    setupOf,
  };
}

