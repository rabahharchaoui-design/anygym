import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { LoadError } from '../../components/LoadError';
import { PLAN_READ_FAILED } from '../../lib/plan/savedPlanWords';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Button } from '../../ui/Button';
import { playExpand, useNav } from '../../ui/nav';
import { useReducedMotionLive } from '../../ui/useReducedMotionLive';
import { DumbbellIcon } from '../../ui/icons';
import { useTapGuard } from '../../hooks/useTapGuard';
import { useQuickTargets } from '../../hooks/useQuickTargets';
import { startDb } from '../../db/bootstrap';
import { getProfile } from '../../db/intake';
import { readSchedule } from '../../db/schedule';
import { getPlanState, weekFor } from '../../db/planState';
import { useActiveGym } from '../../db/useActiveGym';
import { alwaysPicks, getDislikes, readLastHelped, readLastTrained, readRecentMuscles, recordQuickMinutes, startBuilt } from '../../db/quick';
import { getActiveSession, startWorkout } from '../../db/workouts';
import { planById } from '../../data/plans';
import { QUICK_DEPS } from '../../data/quick';
import type { IntakeAnswers } from '../../lib/intake/funnel';
import type { Muscle } from '../../lib/order';
import type { Plan } from '../../lib/plans';
import { canBuild, chipFor, lastChip, planConcept, previewConcept, type Concept, type Dislikes, type QuickInput, type QuickMinutes } from '../../lib/quick';
import { AS_PLANNED } from '../../lib/timeBudget';
import { NOT_SHORTENED, pickFor, trimFor } from '../today/startBudget';
import { startPreviewedDay } from '../today/startPreview';
import { CurateStage } from './CurateStage';
import { MinuteChips } from './MinuteChips';
import { BuilderScreen } from './builder/BuilderScreen';
import { TargetRows, targetKey } from './TargetRows';
import { useDeck } from './useDeck';
import { clearDeck } from './deckMemory';
import { useKeptDeck } from './useKeptDeck';
import { playCollapse, playGrow, snapTitle } from './quickMoments';
import { useReview } from './useReview';
import { baseInput, kitOf } from './quickInput';
import { rackNotSet, rackNotSetWords } from '../../lib/missingGear';
import { equipmentPath, type CameFrom } from '../../ui/takeTo';
import styles from './Quick.module.css';

/** The builder's line when a workout was started meanwhile (the words Today's Undo uses for the same rule). */
export const IN_PROGRESS = 'Another workout is in progress. Your picks stay here.';

// Quick workout (SPEC 20.3, PLAN Q3a1): "How long?" chips, then "Your plan" on top and the eight
// targets as giant type rows (TargetRows), then "Curate it": a deck of the workout, one exercise per
// card. Start workout on every card (3.5f round 3: one label). "Pick exercises myself" opens the swipe
// builder (PLAN Q8, builder/); its "Search the list" and the empty states keep the old picker.

type Loaded = {
  answers: IntakeAnswers | undefined;
  dislikes: Dislikes;
  recent: Muscle[];
  plan: { plan: Plan; dayIndex: number; weekIndex: number; always: Record<string, string> } | null;
  /** PLAN 3.5b: when each muscle last had logged sets (the area days' why lines and rest). */
  lastTrained: Partial<Record<Muscle, number>>;
  lastHelped: Partial<Record<Muscle, number>>;
  now: number;
  /** PLAN Q3b: the time chip last used here (profile.quickIdeas.minutes). */
  saved: number | undefined;
};


export function QuickScreen() {
  const go = useNav();
  const [params] = useSearchParams();
  const gym = useActiveGym();
  const reduced = useReducedMotionLive();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [minutes, setMinutes] = useState<QuickMinutes | null>(() => (params.get('min') ? chipFor(Number(params.get('min'))) : null));
  const [error, setError] = useState('');
  // PLAN 3.5f: opened from Today's Preview: straight into the deck of today's plan day.
  const preview = params.get('preview') === '1';
  const [previewDone, setPreviewDone] = useState(false);
  // Learned this visit: never shown again here either (the profile has them for next time).
  const [neverNow, setNeverNow] = useState<string[]>([]);
  // PLAN Q8: "Pick exercises myself" opens the swipe builder (nothing is saved until Start).
  const [building, setBuilding] = useState(false);

  // One read when the screen opens: the list never reshuffles while the person is choosing. Try again
  // (a failed read on the way to a Preview) reads once more.
  const [reads, setReads] = useState(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      await startDb();
      const now = Date.now();
      const [profile, state, recent, dislikes, lastTrained, lastHelped] = await Promise.all([getProfile(), getPlanState(), readRecentMuscles(now), getDislikes(), readLastTrained(now), readLastHelped(now)]);
      const plan = planById(state?.planId);
      let planPart: Loaded['plan'] = null;
      const schedule = await readSchedule(now);
      if (plan && state && schedule.resolved?.dayIndex != null) {
        const dayIndex = schedule.resolved.dayIndex;
        planPart = { plan, dayIndex, weekIndex: weekFor(state, plan.id), always: await alwaysPicks(plan.id) };
      }
      if (alive) setLoaded({ answers: profile?.intake, dislikes, recent, plan: planPart, lastTrained, lastHelped, now, saved: profile?.quickIdeas?.minutes });
    })().catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [reads]);
  const readAgain = () => {
    setFailed(false);
    setReads((n) => n + 1);
  };

  const chip: QuickMinutes = minutes ?? lastChip(loaded?.saved, loaded?.answers?.minutes);
  // PLAN Q3b: a chip tapped is the one Quick (and Today's build card) opens on next time. Only a
  // preference: a failed write leaves the chip picked now as it is (the URL keeps it for a reload).
  const pickMinutes = (m: QuickMinutes) => {
    setMinutes(m);
    void recordQuickMinutes(m).catch(() => undefined);
  };
  const kit = useMemo(() => (gym ? kitOf(gym) : null), [gym]);
  const base = useMemo(() => (loaded && kit ? baseInput(loaded.answers, kit, { ...loaded.dislikes, never: [...(loaded.dislikes.never ?? []), ...neverNow] }) : null), [loaded, kit, neverNow]);
  const buildable = useMemo(() => (base ? canBuild(base, QUICK_DEPS) : null), [loaded, kit]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Your plan" on top (SPEC 20.3 addendum): today's plan day fitted to the chip, when a plan is active.
  // Worked out for the chip picked; a "never" learned in the deck applies next time.
  const plan = useMemo(() => {
    const p = loaded?.plan;
    if (!p || !kit || !base) return null;
    return planConcept({ plan: p.plan, dayIndex: p.dayIndex, weekIndex: p.weekIndex, minutes: chip, gym: kit, always: p.always, ...(base.never ? { never: base.never } : {}), ...(base.soft ? { soft: base.soft } : {}), ...(base.easyOn ? { easyOn: base.easyOn } : {}), ...(base.experience ? { experience: base.experience } : {}) }, QUICK_DEPS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, kit, chip]);
  // PLAN Q3a1: the eight targets (useQuickTargets reads the log once), each built for this gym and chip.
  const input = useMemo<QuickInput | null>(
    () => (loaded && base ? { base, minutes: chip, recent: loaded.recent, lastTrained: loaded.lastTrained, lastHelped: loaded.lastHelped, now: loaded.now } : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, kit, chip],
  );
  const targets = useQuickTargets(input, QUICK_DEPS);
  // Every workout a row opens, by its row key: the deck memory finds the open one again after a reload.
  const opens = useMemo(() => {
    if (!targets.rows) return null;
    const out = new Map<string, Concept>();
    if (plan) out.set(targetKey('plan'), plan);
    for (const { entry, build } of targets.rows) if (build.ok) out.set(targetKey(entry.id), build.concept);
    return out;
  }, [targets.rows, plan]);

  // ------------------------------------------------------------ the deck
  const deck = useDeck(base, kit, neverNow, setNeverNow, setError);
  const { stage, setStage, curate } = deck;
  // PLAN Q5: the review list under a target's deck (reorder, add, the abs finisher, the gear today).
  const review = useReview(deck, input, kit);

  // PLAN 3.5w: a picked row grows into the deck's top card while the deck fades in (nav.ts
  // playExpand), and Back folds the top card into that row again. Both run on the live screen (no
  // snapshot), so the deck takes a swipe from its first frame.
  const rowOf = (key: string | null) => (key ? document.querySelector<HTMLElement>(`[data-stage="choose"] [data-key="${key}"]`) : null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  // Where the list was scrolled when a row opened its deck: Back puts it there again before the first
  // paint, so the row just used is where the person left it (the shorter deck clamps the scroll).
  const listTop = useRef<number | null>(null);
  // PLAN Q6: the tapped target's type grows into the deck title (stopped by Start or Back mid grow).
  const growing = useRef<(() => void) | null>(null);
  const stopGrow = () => {
    growing.current?.();
    growing.current = null;
  };
  useEffect(() => stopGrow, []);
  const pick = (key: string, c: Concept) => {
    const from = rowOf(key)?.getBoundingClientRect() ?? null;
    const title = snapTitle(rowOf(key)?.querySelector<HTMLElement>('[data-testid="concept-title"]') ?? null);
    listTop.current = rowOf(key)?.closest<HTMLElement>('[data-scroller]')?.scrollTop ?? null;
    setOpenKey(key);
    flushSync(() => curate(c));
    playExpand(document.querySelector<HTMLElement>('[data-stage="deck"]'), document.querySelector<HTMLElement>('[data-stage="deck"] [data-top]'), from);
    stopGrow();
    growing.current = playGrow(title, document.querySelector<HTMLElement>('[data-stage="deck"] [data-testid="deck-title"]'), reduced);
  };
  const backToIdeas = () => {
    stopGrow();
    const from = document.querySelector<HTMLElement>('[data-stage="deck"] [data-top]')?.getBoundingClientRect() ?? null;
    // The kept deck goes with the tap (a reload right after Back is the list, never the deck again).
    clearDeck();
    flushSync(() => setStage(null));
    const scroller = document.querySelector<HTMLElement>('[data-stage="choose"]')?.closest<HTMLElement>('[data-scroller]');
    if (scroller && listTop.current !== null) scroller.scrollTop = listTop.current;
    const row = rowOf(openKey);
    playExpand(document.querySelector<HTMLElement>('[data-stage="choose"]'), row, row ? from : null);
  };

  // PLAN 3.5f round 2: the minutes stay in the URL, and an open deck comes back after a reload.
  useKeptDeck({ minutes, setMinutes, chip, preview, opens, openKey, setOpenKey, stage, setStage });

  // PLAN 3.5f: Preview: today's plan day as the workout will start it (the time picked on Today
  // applied), one lift per card. No plan day to look through: the Quick workout screen as usual.
  useEffect(() => {
    if (!preview || previewDone || !loaded || !kit || !gym) return;
    const p = loaded.plan;
    const day = p?.plan.days[p.dayIndex];
    const pick = p && day ? pickFor(gym.id, p.plan.id, p.dayIndex) : null;
    const trim = p && day && pick && pick.minutes < AS_PLANNED ? trimFor(day, pick.minutes, p.weekIndex).trim : null;
    const concept = p ? previewConcept({ plan: p.plan, dayIndex: p.dayIndex, weekIndex: p.weekIndex, gym: kit, always: p.always, trim, easyOn: base?.easyOn, never: base?.never }, QUICK_DEPS) : null;
    if (concept) curate(concept);
    setPreviewDone(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preview, previewDone, loaded, kit, gym]);

  // ------------------------------------------------------------ start

  const start = useTapGuard(async () => {
    if (!stage || !gym || !stage.items.length) return;
    setError('');
    // PLAN Q6: the deck collapses as the workout opens (decoration: nothing waits for it).
    stopGrow();
    const undoCollapse = playCollapse(document.querySelector<HTMLElement>('[data-deck-part]'), reduced);
    try {
      // The deck is done with once the workout starts: a reload is the workout now, never the deck.
      clearDeck();
      if (preview && stage.plan) {
        // The plan day starts exactly as Today's Start starts it; only the deck's swaps and hidden moves are applied.
        let shortened = true;
        const s = await startPreviewedDay(gym.id, stage.plan, { items: stage.items, removed: stage.removed }, () => (shortened = false));
        return go(`/workout/${s.id}`, { kind: 'push', replace: true, ...(shortened ? {} : { state: { notice: NOT_SHORTENED } }) });
      }
      const session = await startBuilt(gym.id, { id: stage.concept.id, ...(stage.concept.variant ? { variant: stage.concept.variant } : {}), items: stage.items, ...(stage.plan ? { plan: stage.plan } : {}) }, chip);
      openFirst(session);
    } catch {
      undoCollapse();
      setError('Could not start the workout. Try again.');
      // The message asks for another tap: it acts, even inside the double tap window (MP1, Q6 test 5).
      start.release();
    }
  });

  // Straight to the first exercise: the first set is one tap away (SPEC 20.3: under 4 taps).
  const openFirst = (session: { id: string; exerciseIds?: string[] }) => {
    const first = session.exerciseIds?.[0];
    go(first ? `/workout/${session.id}/${encodeURIComponent(first)}` : `/workout/${session.id}`, { kind: 'push', replace: true });
  };

  // PLAN Q8: the swipe builder's Start: the same save path as a curated Quick workout (a non plan Quick workout).
  const startOwn = useTapGuard(async (concept: Parameters<typeof startBuilt>[1], at: QuickMinutes) => {
    if (!gym || !concept.items.length) return;
    setError('');
    try {
      openFirst(await startBuilt(gym.id, concept, at));
    } catch {
      setError('Could not start the workout. Try again.');
    }
  });

  // The search picker on a workout. From the swipe builder with moves added (open bug, Dec 11): they
  // start first, with the chosen minutes, the same way Start starts them; the picker opens on top.
  const pickMyself = useTapGuard(async (own?: { concept: Parameters<typeof startBuilt>[1]; at: QuickMinutes } | null) => {
    setError('');
    try {
      const active = await getActiveSession();
      if (own && gym && own.concept.items.length) {
        // Open bug Dec 14 (tests/codex-tfa-builder-active-tab.spec.ts): one workout at a time (db/quick.ts
        // startBuilt returns the one in progress). Started meanwhile (another tab): the picks are never lost
        // silently: the builder says so plainly and keeps them and the minutes.
        if (active) return setError(IN_PROGRESS);
        const session = await startBuilt(gym.id, own.concept, own.at);
        return go(`/workout/${session.id}`, { kind: 'push', replace: true, state: { addOpen: true } });
      }
      const session = active ?? (await startWorkout((await startDb()).id));
      go(`/workout/${session.id}`, { kind: 'push', replace: true });
    } catch {
      setError('Could not start the workout. Try again.');
    }
  });

  const noRack = !!kit && rackNotSet(kit);
  const setRack: CameFrom = { back: '/quick', backLabel: 'Back to Quick workout', rack: true };
  const addEquipment = () => gym && go(equipmentPath(gym.id), { kind: 'push', ...(noRack ? { state: setRack } : {}) });

  // ------------------------------------------------------------ screens

  if (building && !stage)
    return <BuilderScreen input={input} chip={chip} reduced={reduced} error={error} onBack={() => (setError(''), setBuilding(false))} onSearch={(concept, at) => void pickMyself(concept && { concept, at })} onStart={(c, at) => void startOwn(c, at)} />;
  if (stage) return <CurateStage deck={deck} reduced={reduced} error={error} onBack={preview ? () => go('/', { kind: 'pop' }) : backToIdeas} onStart={() => void start()} {...(preview ? { preview: { title: stage.concept.title } } : { review })} />;
  // Preview (PLAN 3.5f) whose read failed: what happened, Back and Try again, never a blank screen.
  if (preview && !previewDone && failed)
    return (
      <div className={styles.screen} data-stage="choose">
        <TopBar title="Quick workout" leading={<BackButton onPress={() => go('/', { kind: 'pop' })} label="Back to Today" />} />
        <LoadError text={PLAN_READ_FAILED} onRetry={readAgain} />
      </div>
    );
  // Preview (PLAN 3.5f): while the plan day is read, never the choose screen for a moment.
  if (preview && !previewDone) return <div className={styles.screen} data-stage="deck" data-testid="preview-loading" />;

  const nothing = buildable === false;
  return (
    <div className={styles.screen} data-stage="choose">
      <TopBar title="Quick workout" leading={<BackButton to="/" label="Back to Today" />} />
      {failed || targets.failed ? (
        <section className={styles.emptyBox} data-testid="quick-empty">
          <h2 className={styles.emptyTitle}>Could not read your workouts</h2>
          <p className={styles.emptyText}>You can still pick exercises yourself.</p>
          <Button onClick={() => void pickMyself()}>Pick exercises myself</Button>
        </section>
      ) : nothing ? (
        // Round 2 (B5): nothing at all can be built here: no chips, the honest reason, the fix first.
        <section className={styles.emptyBox} data-testid="quick-empty">
          <span className={styles.emptyIcon} aria-hidden="true">
            <DumbbellIcon width={36} height={36} strokeWidth={1.6} />
          </span>
          <h2 className={styles.emptyTitle}>Not enough here to build one yet</h2>
          {/* FS1: true in every state that reaches it (quickEmpty-fs1.test.ts): thin gear, a newer lifter's rules, a never list. */}
          <p className={styles.emptyText}>{noRack && `${rackNotSetWords(kit)}. `}We only build with moves we can show you, and too few of them suit this gym and what you've told us.</p>
          <Button onClick={addEquipment}>{noRack ? 'Set your dumbbells' : 'Add equipment'}</Button>
          <Button variant="secondary" onClick={() => void pickMyself()}>
            Pick exercises myself
          </Button>
        </section>
      ) : (
        <>
          <section className={`${styles.section} ${styles.longSection}`} aria-labelledby="quick-long">
            <h2 id="quick-long" className={styles.sectionTitle}>
              How long?
            </h2>
            <MinuteChips chip={chip} labelledBy="quick-long" onPick={pickMinutes} />
          </section>
          <section className={styles.section} aria-labelledby="quick-pick">
            <h2 id="quick-pick" className={styles.sectionTitle}>
              What do you want to train?
            </h2>
            <TargetRows plan={plan} rows={targets.rows} onPick={pick} onSetRack={addEquipment} />
          </section>
          <button type="button" className={`${styles.myself} pressable`} onClick={() => setBuilding(true)} data-testid="pick-myself">
            Pick exercises myself
          </button>
        </>
      )}
      <p className={styles.error} role="status">
        {error}
      </p>
    </div>
  );
}
