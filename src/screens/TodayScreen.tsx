import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { TopBar } from '../ui/TopBar';
import { Button } from '../ui/Button';
import { Skeleton } from '../ui/Skeleton';
import { ChevronRight, CoachIcon } from '../ui/icons';
import { useNav } from '../ui/nav';
import { GymPill } from '../components/GymPill';
import { LoadError } from '../components/LoadError';
import { TAB_TOAST_BOTTOM, Toast, type ToastMessage } from '../ui/Toast';
import { planById } from '../data/plans';
import { dayIndexOf } from '../lib/plans';
import { useTodayData } from '../hooks/useTodayData';
import { useSchedule } from '../hooks/useSchedule';
import { registryWords, usePlanRegistry } from '../hooks/usePlanRegistry';
import { WeekScheduleSheet } from './today/WeekScheduleSheet';
import { FixedDaysSheet } from './today/FixedDaysSheet';
import { RecoveryCard } from './today/RecoveryCard';
import { restDayWords, restingWords } from '../lib/plan/scheduleWords';
import { db } from '../db/schema';
import { startDb } from '../db/bootstrap';
import { setNextDay } from '../db/planState';
import { startPlanDay, startWorkout } from '../db/workouts';
import { useDiscard } from './today/useDiscard';
import { usePending } from '../hooks/usePending';
import { useTapGuard } from '../hooks/useTapGuard';
import { applyUpdate, isUpdateReady, onUpdateReady } from '../lib/pwaUpdate';
import { finishFirst } from '../lib/finishFirst';
import { appActivity } from '../pwa';
import { registerTap } from '../lib/secretTaps';
import { DayCard } from './today/DayCard';
import { useNextUpSwaps } from '../hooks/useNextUpSwaps';
import { ChangeDaySheet } from './today/ChangeDaySheet';
import { BackupReminder } from './today/BackupReminder';
import { useBackup } from './settings/useBackup';
import { reminderReason, shouldRemind, SNOOZE_MS } from '../lib/backupReminder';
import 'virtual:eager-css/screens/workout/TimeBudgetSheet';
import { lazySheet } from '../components/LazySheet';
import type { StuckProps } from './workout/FinishSheets';
import { applyNextStart, localDay, NOT_SHORTENED, pickFor, readNextStart, trimFor, writeNextStart } from './today/startBudget';
import { saveFreeingRoom } from '../lib/storageFull';
import { useActiveGymRead } from '../db/useActiveGym';
import { useProfile } from '../hooks/useProfile';
import { rememberBudget } from '../db/timeBudget';
import { AS_PLANNED, fitWords } from '../lib/timeBudget';
import { canBuild, lastChip } from '../lib/quick';
import { QUICK_DEPS } from '../data/quick';
import { baseInput, kitOf } from './quick/quickInput';
import { rackNotSet, rackNotSetWords } from '../lib/missingGear';
import { equipmentPath, type CameFrom } from '../ui/takeTo';
import { useCoach } from './today/useCoach';
import { CoachCard, CoachLine } from './today/CoachCard';
import { FreshMuscles } from './today/FreshMuscles';
import { LeveledUpSheet } from './today/LeveledUpSheet';
import { applyLighterWeek } from './today/coachStart';
import { ResumeCard } from './today/ResumeCard';
import { useArrivalToast } from './today/useArrivalToast';
import { useToastRoom } from './today/useToastRoom';
import { WelcomeTour } from './today/WelcomeTour';
import { WeekGoal } from './today/WeekGoal';
import { useWeekGoal } from '../hooks/useWeekGoal';
import { ArtScene } from '../ui/art/lazy';
import { shouldShowTour } from '../lib/welcomeTour';
import styles from './TodayScreen.module.css';
import { useToastTimeout } from '../ui/useToastTimeout';

/** Its own file (the workout's too), fetched once Today has loaded; its styles stay here, in their old place. */
const TimeBudgetSheet = lazySheet(() => import('./workout/TimeBudgetSheet').then((m) => m.TimeBudgetSheet), 'How much time today?');
/** "Keep the set you deleted?", the workout's own sheet: asked before an empty workout is discarded. */
const UndoStuckSheet = lazySheet<StuckProps & { open: boolean }>(() => import('./workout/FinishSheets').then((m) => m.UndoStuckSheet), 'Keep it deleted?');

const NO_LOGGED: Readonly<Record<string, number>> = {};

export function TodayScreen() {
  const go = useNav();
  // Hidden: 7 taps on the title within 3 s opens the viewport diagnostics (PLAN 1.10b).
  const titleTaps = useRef<number[]>([]);
  const onTitleTap = () => {
    const r = registerTap(titleTaps.current, Date.now());
    titleTaps.current = r.taps;
    if (r.fired) go('/dev/viewport');
  };
  const location = useLocation();
  const { dbOpen, live } = useTodayData();
  const schedule = useSchedule(dbOpen);
  const registry = usePlanRegistry();
  // A failed read shows "Could not load workouts · Try again", never a false "Pick a plan"; the last
  // good result stays on screen (PLAN 1.7f).
  // PLAN 3.8: the coach reads with Today, so its card never shifts the page in after the rest.
  const coach = useCoach(dbOpen);
  // PLAN 5.1: the weekly goal ring reads on its own; Today never waits for it (its slot keeps its size).
  const week = useWeekGoal(dbOpen);
  const [seeChanges, setSeeChanges] = useState(false);
  const data = { ready: dbOpen && live.ready && live.data != null && coach.ready && schedule.ready && !!schedule.data, value: live.data ?? undefined };
  const failed = dbOpen && (live.error !== null || schedule.error !== null) && !data.ready;
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [updateReady, setUpdateReady] = useState(isUpdateReady);
  const [error, setError] = useState(false);
  // false: closed; true: open; a number: open with that day picked (a tapped pip).
  const [changing, setChanging] = useState<boolean | number>(false);

  useEffect(() => onUpdateReady(setUpdateReady), []);

  // The toast sits just above the tab bar (gate 3), opaque, never over the cards' buttons.
  const quickRef = useRef<HTMLButtonElement>(null);
  const toastBottom = TAB_TOAST_BOTTOM;
  // The toast is over no button, and Today stays at its top (screens/today/useToastRoom.ts).
  const stackRef = useRef<HTMLDivElement>(null);
  useToastRoom(toast, data.ready, stackRef, quickRef);

  // Back from Finish (a toast in the state): the whole page fades in together, once it has its data.
  const [arrived] = useState(() => !!(location.state as { toast?: string } | null)?.toast);
  useToastTimeout(toast, setToast);

  // A message from the workout screen ("Workout saved · 6 sets"), shown once, with its Undo.
  useArrivalToast(toast, setToast, go);

  const backUp = useBackup(setToast);
  const active = data.value?.active ?? null;
  // PLAN 3.5g: one card at a time: never the backup reminder on a day the coach has a card.
  const remind =
    data.ready &&
    !coach.busy &&
    shouldRemind({ sessions: data.value?.finished ?? 0, lastBackupAt: data.value?.lastBackupAt, snoozeUntil: data.value?.snoozeUntil, activeWorkout: active !== null, now: Date.now() });
  // The backup code is its own file (not in the first download), precached like the rest of the app.
  const later = () => {
    const until = Date.now() + SNOOZE_MS;
    void import('../db/backup').then((m) => m.snoozeBackupReminder(until)).catch(() => setToast({ id: Date.now(), text: 'Could not save that. Try again.' }));
  };
  const planState = data.value?.planState ?? null;
  const plan = planById(planState?.planId);
  // Issue #18 (SPEC 13.1): a plan in use the saved-plan registry has not read is a failed read,
  // never "no plan". Same guard as the Plan tab: never "Pick a plan" while that plan is unread.
  const planUnread = !!planState?.planId && !plan && registry.state !== 'ready';

  const quick = useTapGuard(async () => {
    setError(false);
    try {
      const session = active ?? (await startWorkout((await startDb()).id));
      go(`/workout/${session.id}`, { kind: 'push' });
    } catch {
      setError(true);
    }
  });

  // PLAN 3.6 (SPEC 7.4): "How much time today?" before Start, from the day card's estimate.
  // Open bug TF1-reads: a gym that could not be read is said, with Try again, never an old gym's equipment.
  const gymRead = useActiveGymRead();
  const gym = gymRead.gym;
  const profile = useProfile();
  const intakeAnswers = profile.data?.intake;
  const dislikes = profile.data?.dislikes;
  // PLAN Q3b: the chip last used in Quick (else the intake's), the one Quick opens on.
  const buildMin = lastChip(profile.data?.quickIdeas?.minutes, intakeAnswers?.minutes);
  const buildable = useMemo(() => (gym ? canBuild(baseInput(intakeAnswers, kitOf(gym), dislikes), QUICK_DEPS) : null), [gym, intakeAnswers, dislikes]);
  const [timeOpen, setTimeOpen] = useState(false);
  const [pickTick, setPickTick] = useState(0);
  const resolved = schedule.data?.resolved;
  const nextIndex = resolved?.dayIndex ?? 0;
  const blocked = !!plan && resolved?.dayIndex === null;
  const nextDay = plan?.days[nextIndex];
  const nextWeek = plan && planState && plan.progressionMode === 'weekly_table' ? planState.weekIndex : 0;
  void pickTick;
  const pick = plan && nextDay ? pickFor(gym?.id, plan.id, nextIndex) : null;
  const picked = pick && nextDay && pick.minutes < AS_PLANNED ? trimFor(nextDay, pick.minutes, nextWeek) : null;
  // PLAN G1c: what this gym swaps in the day up next, through the switch preview's own function.
  const swaps = useNextUpSwaps({ plan, dayIndex: nextIndex, weekIndex: nextWeek, gym, always: schedule.data?.always, trim: picked?.trim, easyOn: schedule.data?.easyOn });
  const applyTime = (minutes: number, r: { trim: unknown; minutes: number; fits: boolean }) => {
    setTimeOpen(false);
    if (!gym || !plan) return;
    const before = readNextStart();
    const gymBefore = gym.timeBudgetMin;
    writeNextStart(r.trim ? { gymId: gym.id, planId: plan.id, dayIndex: nextIndex, minutes, date: localDay() } : null);
    setPickTick((n) => n + 1);
    rememberBudget(gym.id, minutes).catch(() => undefined);
    const shown: ToastMessage = {
      id: Date.now(),
      text: r.trim ? `${fitWords(r)} when you start` : 'The whole day, as planned',
      action: {
        label: 'Undo',
        onPress: () => {
          setToast((cur) => (cur?.id === shown.id ? null : cur));
          writeNextStart(before);
          setPickTick((n) => n + 1);
          if (gymBefore !== undefined) rememberBudget(gym.id, gymBefore).catch(() => undefined);
        },
      },
    };
    setToast(shown);
  };

  // PLAN 3.5g: an empty workout in progress goes with one tap, with Undo (SPEC 13.1).
  const { discard, deletedAsk } = useDiscard(active?.id, setToast);

  // PLAN POL2: Start shows its bar while the workout is being made (read only: the same promise).
  const starting = usePending();
  const startDay = useTapGuard(() => void starting.track(startDayRun()));
  const startDayRun = async () => {
    if (!plan || !planState || blocked) return;
    setError(false);
    try {
      const session = await startPlanDay((await startDb()).id, plan.id, nextIndex);
      // A lighter week (PLAN 3.8): one set fewer on its exercises, this workout only.
      await applyLighterWeek(session).catch(() => 0);
      // The time picked on Today for this day trims the workout now (never anything not picked).
      // PLAN SV5 (C): a full phone frees cached pictures and tries once more; a failure still opens the
      // workout (in full) and says so there.
      const shortened = await saveFreeingRoom(async () => applyNextStart(session, (await db.sets.where('sessionId').equals(session.id).count()) > 0)).then(() => true, () => false);
      // The day card expands into the workout and Start becomes its header (SPEC 13.2).
      go(`/workout/${session.id}`, { kind: 'expand', state: { expand: true, ...(shortened ? {} : { notice: NOT_SHORTENED }) } });
    } catch {
      setError(true);
    }
  };

  const pickDay = async (dayIndex: number) => {
    setChanging(false);
    try {
      await setNextDay(dayIndex);
    } catch {
      setError(true);
    }
  };

  return (
    <>
      <TopBar
        title="Today"
        pinned
        onTitleTap={onTitleTap}
        trailing={
          <div className={styles.trailing}>
            {updateReady && (
              <button
                type="button"
                className={`${styles.update} pressable`}
                onClick={() =>
                  void applyUpdate().then(async (applied) => {
                    // PLAN R6 (4): say which one is in the way, a workout or a run (the countdown counts).
                    if (applied) return;
                    const words = finishFirst(await appActivity(), 'update');
                    // Nothing in the way any more (it just ended): one more try, never a wrong reason.
                    if (words) setToast({ id: Date.now(), text: words });
                    else void applyUpdate();
                  })
                }
              >
                Update ready
              </button>
            )}
          </div>
        }
        giant
      >
        {/* PLAN M14: no gear; Settings is the You tab. The gym stays (SPEC 19), as a small outlined
            label under the title (board 01, PLAN M17). */}
        {/* PLAN G1b: a gym never asked gets the slim "Check what <gym> has" row, never during a workout. */}
        <GymPill align="label" onToast={setToast} askCheck={data.ready && !failed && !active} />
      </TopBar>
      <div className={styles.stack} ref={stackRef} data-room data-arrive={arrived || undefined} data-ready={data.ready || failed || undefined}>
        {(live.error || schedule.error) && dbOpen ? (
          <LoadError text={failed ? "We couldn't read your saved workouts. Try again, or start a quick workout." : 'Could not load workouts'} onRetry={() => { live.retry(); schedule.retry(); }} />
        ) : null}
        {gymRead.failed ? <LoadError text="Could not read your gym" onRetry={gymRead.retry} /> : null}
        {registry.state === 'failed' ? <LoadError text={registryWords(registry.missing)} onRetry={registry.retry} /> : null}
        {failed ? null : !data.ready ? (
          <Skeleton height={248} />
        ) : active && plan && planState && active.planId === plan.id && dayIndexOf(plan, active.dayId) >= 0 ? (
          // The plan day in progress: the day card stays, as the one card, with Resume (1.7e).
          <DayCard
            plan={plan}
            state={planState}
            active={{ dayIndex: dayIndexOf(plan, active.dayId), sets: data.value?.activeSets ?? 0 }}
            flexible={schedule.data?.style !== 'fixed'}
            weekDays={schedule.data?.weekDays}
            onStart={() => void quick()}
            onChangeDay={() => undefined}
          />
        ) : active ? (
          <ResumeCard active={active} sets={data.value?.activeSets ?? 0} empty={!!data.value?.activeEmpty} onResume={() => void quick()} onDiscard={discard} />
        ) : blocked ? (
          <RecoveryCard plan={plan!} nextIndex={resolved?.anywayIndex} words={restingWords(resolved, Date.now())} onTrain={(i) => void pickDay(i)} />
        ) : plan && planState ? (
          <DayCard
            plan={plan}
            state={{ ...planState, nextDayIndex: nextIndex }}
            flexible={schedule.data?.style !== 'fixed'}
            rest={restDayWords(schedule.data?.restDay, nextDay?.n ?? nextIndex + 1, Date.now())}
            weekDays={schedule.data?.weekDays}
            onStart={() => void startDay()}
            starting={starting.busy}
            onChangeDay={(i) => setChanging(i ?? true)}
            onTime={gym ? () => setTimeOpen(true) : undefined}
            onPreview={gym ? () => go('/quick?preview=1', { kind: 'push' }) : undefined}
            swaps={swaps}
            {...(picked?.trim ? { minutes: picked.minutes, fitsIn: pick!.minutes } : {})}
          />
        ) : planUnread ? (
          // Still reading: the day card's skeleton. A failed read leaves this empty; the error line above is the answer.
          registry.state === 'loading' ? <Skeleton height={248} /> : null
        ) : (
          <section className={styles.pick} aria-label="Pick a plan" data-tour="pick">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-3)' }}>
              <h2 className={styles.pickTitle}>Pick a plan</h2>
              <ArtScene name="today" width={80} />
            </div>
            <p className={styles.pickSub}>Follow a plan and every day is lined up for you: exercises, sets and rest.</p>
            <Button onClick={() => go('/plans', { kind: 'tab' })}>See plans</Button>
          </section>
        )}
        {/* PLAN 3.6f: a week to week schedule says its days right under the day. */}
        {data.ready && !failed && <WeekScheduleSheet schedule={schedule} active={!!active} onNotice={(text) => setToast({ id: Date.now(), text })} />}
        {data.ready && !failed && <FixedDaysSheet schedule={schedule} />}
        {/* PLAN 5.1 (SPEC 17): this week against the goal and the weekly streak, under Start. */}
        {data.ready && !failed && !week.error && <WeekGoal week={week.ready ? (week.data ?? null) : null} />}
        {/* PLAN 3.8 (SPEC 15): the coach's one card, or its one line, never both. */}
        {data.ready && !failed && (
          <>
            <CoachCard card={coach.today?.card ?? null} data={coach.data} onToast={setToast} onSeeChanges={() => setSeeChanges(true)} onStartDay={() => void startDay()} />
            {!coach.today?.card && <CoachLine line={coach.today?.line ?? null} />}
          </>
        )}
        {/* PLAN 3.5a (SPEC 20.3): past the intake, Quick workout builds it for you, 30 min preselected.
            Round 2 (B5): only when this gym can build one; else the way to make it able to. */}
        {data.ready && !active && !!profile.data?.intakeDoneAt && buildable !== null &&
          (buildable ? (
            <button type="button" className={`${styles.build} pressable`} onClick={() => go(`/quick?min=${buildMin}`, { kind: 'push' })} data-testid="build-card" data-tour="quick">
              <span className={styles.buildIcon} aria-hidden="true">
                <CoachIcon width={20} height={20} strokeWidth={2.2} />
              </span>
              <span className={styles.buildText}>
                {/* 3.5b round 4 (P15), Q3b: the minutes Quick opens on (last used there, else the intake's). */}
                <span className={`${styles.buildLabel} num`}>Got {buildMin} min? I'll build it</span>
                <span className={styles.buildSub}>Pick a workout, tweak it, start</span>
              </span>
              <ChevronRight className={styles.buildChevron} width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className={`${styles.quick} pressable`} onClick={() => gym && go(equipmentPath(gym.id), { kind: 'push', ...(rackNotSet(gym) ? { state: { back: '/', backLabel: 'Back to Today', rack: true } satisfies CameFrom } : {}) })} data-testid="build-equipment">
              <span className={styles.quickLabel}>Add your equipment to get built workouts</span>
              <span className={styles.quickSub}>{gym && rackNotSet(gym) ? rackNotSetWords(gym) : 'Too little here that we can show you yet'}</span>
            </button>
          ))}
        {/* Also when the saved workouts could not be read: a quick workout still works (no dead end).
            Round 2 (B7): the picker first flow, as SPEC 20.3 names it, a quieter row. */}
        {((data.ready && !active) || failed) && (
          // 3.5b round 4 (P15): the picker has one label on Today and on Quick workout.
          <button type="button" ref={quickRef} className={`${styles.quick} pressable`} data-small="" onClick={() => void quick()} data-testid="quick-card" aria-label="Quick workout: pick exercises myself">
            <span className={styles.quickLabel}>Pick exercises myself</span>
            {/* PLAN M19b: the row with a chevron, so it reads as a way in, not a heading. */}
            <ChevronRight className={styles.buildChevron} width={20} height={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
        {/* Competitor gap 4: from logged sets only; nothing logged lately, no card. */}
        {data.ready && !failed && !active && <FreshMuscles bands={coach.fresh} named={coach.freshNamed} unmapped={coach.unmapped} unshaped={coach.unshaped} />}
        <BackupReminder
          show={remind}
          reason={reminderReason({ onlyHere: data.value?.onlyHere ?? 0, lastBackupAt: data.value?.lastBackupAt, now: Date.now() })}
          onBackUp={() => void backUp()}
          onLater={later}
        />
        <p className={styles.error} role="status">
          {error ? 'Could not start a workout. Try again.' : ''}
        </p>
      </div>
      {plan && planState && (
        <ChangeDaySheet
          open={changing !== false}
          picked={typeof changing === 'number' ? changing : undefined}
          onClose={() => setChanging(false)}
          plan={plan}
          state={planState}
          onPick={(i) => void pickDay(i)}
        />
      )}
      {plan && nextDay && !blocked && (
        <TimeBudgetSheet
          open={timeOpen}
          onClose={() => setTimeOpen(false)}
          day={nextDay}
          weekIndex={nextWeek}
          initial={pick?.minutes ?? gym?.timeBudgetMin ?? profile.data?.intake?.minutes}
          current={picked?.trim ?? undefined}
          logged={NO_LOGGED}
          onApply={applyTime}
        />
      )}
      <LeveledUpSheet
        open={seeChanges && coach.today?.card?.kind === 'leveled_up'}
        onClose={() => setSeeChanges(false)}
        changes={coach.today?.card?.kind === 'leveled_up' ? coach.today.card.changes : []}
      />
      <UndoStuckSheet sessionId={active?.id ?? ''} {...deletedAsk} />
      <Toast toast={toast} bottom={toastBottom} />
      {/* PLAN 3.5u: once, right after a first intake; never over a toast and its Undo. */}
      <WelcomeTour show={shouldShowTour(profile.data?.welcomeTour, { ready: data.ready && !schedule.data?.asksWeek && !failed && buildable !== null && !toast, activeWorkout: active !== null })} />
    </>
  );
}
