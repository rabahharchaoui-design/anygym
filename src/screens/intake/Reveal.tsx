// The plan reveal (SPEC 14 step 14, PLAN 3.3, 3.5): the week builds in, one plain line on why it
// fits, then an accent check draws itself. PLAN 3.5u: "Looks good" saves the plan and lands on Today
// (with its short welcome); the intake never starts a workout. A curated plan that truly matches the
// answers shows as it is; otherwise the generator builds "Your plan" from the answers (PLAN 3.5),
// saved on the phone when it is chosen, with the curated plans that fit as other choices. When even
// the generator cannot build a week here it says why; Today has the quick workout.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type MutableRefObject } from 'react';
import { scheduleStyleOf } from '../../lib/plan/schedule';
import { focusPeriod } from '../../lib/plan/focusWords';
import { RevealFocus } from './RevealFocus';
import { BackButton } from '../../ui/BackButton';
import { BottomCTA } from '../../ui/BottomCTA';
import { ChoiceCard } from '../../ui/ChoiceCard';
import { useNav } from '../../ui/nav';
import { isLongTitle, titleVars } from '../../ui/titleFit';
import { titleFitClass, useTitleFit } from '../../ui/useTitleFit';
import { useTapGuard } from '../../hooks/useTapGuard';
import { usePlanRegistry } from '../../hooks/usePlanRegistry';
import { usePlanPlace } from '../../hooks/usePlanPlace';
import type { IntakeAnswers } from '../../lib/intake/funnel';
import { savedNameOf } from '../../lib/intake/easePlan';
import { explainPick, noPlanWords, pickPlan, weekOf } from '../../lib/intake/planPick';
import { generatorInputOf } from '../../lib/intake/yourPlan';
import { focusFit } from '../../lib/intake/focusFit';
import { persistAnswers, persistRedo } from './persist';
import { useMoreBelow } from './useMoreBelow';
import { PLANS, definitionPlan, planById, savedPlans } from '../../data/plans';
import { SWAP_DATA } from '../../data/patterns';
import { easyRule } from '../../data/order';
import { generate } from '../../data/generator';
import { easedPick } from '../../data/easedPlan';
import { planFit } from '../../lib/intake/planFit';
import { clearIntakeDraft } from '../../db/intake';
import { startDb } from '../../db/bootstrap';
import { armWelcomeTour } from '../../db/welcomeTour';
import { choosePlan } from '../../db/planState';
import { saveGeneratedPlan } from '../../db/savedPlans';
import { REDO_UNSAVED, STAYS_HERE } from './copy';
import { ArtScene } from '../../ui/art/lazy';
import styles from './Intake.module.css';
import revealStyles from './IntakeReveal.module.css';
import rowStyles from './IntakeRows.module.css';

type Props = { answers: IntakeAnswers; redo: boolean; onBack: () => void; baseline: MutableRefObject<IntakeAnswers | undefined>; onChange: (a: IntakeAnswers) => void };

export function Reveal({ answers, redo, onBack, baseline, onChange }: Props) {
  const go = useNav();
  const pick = useMemo(() => pickPlan(PLANS, SWAP_DATA, answers, easyRule(answers.easyOn)), [answers]);
  // A curated plan that truly matches (the accent check) needs nothing built.
  const exact = useMemo(() => {
    if (pick.kind !== 'plan') return false;
    return explainPick(pick.plan, answers, pick.fit.swapped, pick.fit.noFit.length).check;
  }, [pick, answers]);
  // PLAN 3.5: otherwise "Your plan" from the answers, when the generator can build one here.
  const built = useMemo(() => (exact ? null : generate(generatorInputOf(answers))), [exact, answers]);
  // No shipped plan fits as it is and none can be built: the one that fits best, made around their joints (SPEC 15).
  const eased = useMemo(() => (pick.kind === 'none' && built && !built.ok ? easedPick(answers) : null), [pick, built, answers]);
  // The saved plans are read as the app starts; a name taken there gets its number here, as it will be saved.
  const saved = usePlanRegistry().state;
  const mine = useMemo(() => (built?.ok ? definitionPlan(built.plan) : eased && saved && { ...eased.plan, name: savedNameOf(eased.raw, eased.plan, savedPlans()) }) ?? undefined, [built, eased, saved]);
  /** What is saved when `mine` is chosen: a definition of its own, never a shipped plan. */
  const definition = (built?.ok ? built.plan : eased?.raw) as Record<string, unknown> | undefined;
  // PLAN 3.6f: what did not fit, and a day or minutes only when a rebuild with it really fits more.
  const focusNote = useMemo(() => (built?.ok ? focusFit(answers, built.applied.focusReport, (a) => { const r = generate(generatorInputOf(a)); return r.ok ? r.applied.focusReport : undefined; }) : null), [built, answers]);
  const [chosenId, setChosenId] = useState(mine ? mine.id : pick.kind === 'plan' ? pick.plan.id : null);
  useEffect(() => { setChosenId(mine ? mine.id : pick.kind === 'plan' ? pick.plan.id : null); }, [mine?.id]); // A rebuild replaces the generated choice.
  const isMine = !!mine && chosenId === mine.id;
  const plan = isMine ? mine : planById(chosenId ?? undefined);
  const nameRef = useRef<HTMLParagraphElement>(null);
  useTitleFit(nameRef, plan?.name ?? '');
  // A last resort (made for another kind of place) is no choice beside a plan built for this one.
  const fits = pick.kind === 'plan' && !(pick.lastResort && mine) ? [pick.plan, ...pick.others] : [];
  // Round 3 and the truth pass: a rebuild keeps the person's place. The day list follows it (the weekday each day
  // will really fall on), and when the place cannot be kept the reveal says so before they accept.
  const place = usePlanPlace(plan);
  const week = plan ? weekOf(plan, answers, { order: place.order, now: Date.now() }) : [];
  // B1: the moves the day list will swap at this gym are said, never hidden.
  const fit = useMemo(() => (plan && (!isMine || eased) ? planFit(SWAP_DATA, plan, answers, easyRule(answers.easyOn)) : null), [plan, isMine, eased, answers]);
  const words = plan ? explainPick(plan, answers, fit?.swapped ?? 0, fit?.noFit.length ?? 0, isMine && built?.ok ? built.applied : undefined, isMine ? eased?.eased : undefined) : null;
  const none = noPlanWords(answers.place);
  // Why the generator could not build a week here, in its own words (never a padded plan).
  const failure = built && !built.ok ? built.reason : null;

  // A first intake saves the answers as the reveal opens (profile, units, the first gym, the muscle map body).
  // A redo writes nothing here: its draft keeps the answers, and leaving changes nothing (Dec 26).
  const [error, setError] = useState('');
  const save = () => {
    const p = persistAnswers(answers, baseline);
    p.catch(() => setError('Could not save your answers. Try again.'));
    return p;
  };
  useEffect(() => {
    if (!redo) void save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers]);

  const scroller = useRef<HTMLElement>(null);
  useMoreBelow(scroller);

  const busy = useRef(false);
  const act = useTapGuard(async () => {
    if (busy.current) return;
    busy.current = true;
    setError('');
    try {
      if (redo) {
        await startDb();
        const r = await persistRedo({
          answers,
          ...(baseline.current ? { start: baseline.current } : {}),
          ...(plan ? { planId: plan.id } : {}),
          ...(isMine && definition ? { generated: definition } : {}),
        });
        await clearIntakeDraft(undefined, true);
        if (!r) {
          go('/settings', { kind: 'pop', replace: true });
          return;
        }
        go('/', { kind: 'pop', replace: true, state: r.changed ? { toast: 'Plan saved', planUndo: { chosen: r.state, previous: r.previous ?? null } } : { toast: 'Answers saved' } });
        return;
      }
      await save();
      await startDb();
      // PLAN 3.5u: a first run ends on Today, plan chosen, nothing started. With no plan Today
      // offers the quick workout and Plans.
      if (plan) {
        if (isMine && definition) await saveGeneratedPlan(definition);
        await choosePlan(plan.id);
      }
      // The welcome is a nicety: a failed write never keeps anyone in the funnel.
      await armWelcomeTour().catch(() => undefined);
      await clearIntakeDraft();
      go('/', { kind: 'fade', replace: true });
    } catch {
      setError('Could not save that. Try again.');
    } finally {
      busy.current = false;
    }
  });

  // B2: the plan already shown is not offered again; "Your plan" comes back as a choice once another is picked.
  const others = [...(mine && !isMine ? [mine] : []), ...fits.filter((p) => p.id !== chosenId)];
  const label = redo ? (plan ? 'Use this plan' : 'Done') : plan ? 'Looks good' : 'Go to Today';

  return (
    <div className={styles.screen} data-testid="intake" data-step="reveal">
      <header className={styles.top}>
        <BackButton label="Back" onPress={onBack} />
        <div className={styles.progress} aria-hidden="true">
          <span className={styles.progressFill} style={{ width: '100%' }} />
        </div>
        <span className={styles.topSpacer} aria-hidden="true" />
      </header>
      <main ref={scroller} className={styles.body} data-scroller>
        <div className={revealStyles.revealHead}>
          {/* The check is earned by a true match only, never by a closest plan or no plan. */}
          {words?.check && (
            <svg className={revealStyles.check} viewBox="0 0 52 52" aria-hidden="true" data-testid="reveal-check">
              <circle className={revealStyles.checkRing} cx="26" cy="26" r="23" pathLength={1} />
              <path className={revealStyles.checkMark} d="M15 27 L23 35 L38 18" pathLength={1} />
            </svg>
          )}
          <h1 className={styles.title}>{words ? words.title : none.title}</h1>
          {/* PLAN 3.6h: the plan ready hero, for a plan only (never for "no plan"). */}
          {plan && <ArtScene name="planReady" width={72} end />}
        </div>
        <section className={revealStyles.planCard} aria-label={plan ? plan.name : 'No plan yet'} data-testid="reveal-card">
          {plan && <p ref={nameRef} className={`${revealStyles.planName}${titleFitClass(plan.name)}`} data-testid="reveal-plan-name" style={isLongTitle(plan.name) ? (titleVars(plan.name) as CSSProperties) : undefined}>{plan.name}</p>}
          {words?.summary ? (
            <>
              {/* Round 3 (B2): one honest line up front; the fit details one tap away, every fact kept. */}
              <p className={revealStyles.reason} data-testid="reveal-summary">
                {words.summary}
                {words.goals && (
                  <>
                    {' '}
                    <span data-testid="reveal-goals">{words.goals}</span>
                  </>
                )}
              </p>
              <details className={revealStyles.why} data-testid="reveal-why">
                <summary className={`${revealStyles.whySummary} pressable`}>Why this plan</summary>
                <p className={revealStyles.caveat} data-testid="reveal-reason">
                  {words.reason}
                </p>
                {words.warning && (
                  <p className={revealStyles.caveat} data-testid="reveal-warning">
                    {words.warning}
                  </p>
                )}
              </details>
            </>
          ) : (
            <>
              <p className={revealStyles.reason} data-testid="reveal-reason">
                {words ? words.reason : redo ? REDO_UNSAVED : none.saved}
              </p>
              {words?.goals && (
                <p className={revealStyles.caveat} data-testid="reveal-goals">
                  {words.goals}
                </p>
              )}
              {words?.warning && (
                <p className={revealStyles.caveat} data-testid="reveal-warning">
                  {words.warning}
                </p>
              )}
            </>
          )}
          {!plan && failure && (
            <p className={revealStyles.caveat} data-testid="reveal-failure">
              {failure}
            </p>
          )}
          {!plan && (
            <p className={revealStyles.caveat} data-testid="reveal-quick">
              {none.quick}
            </p>
          )}
          {isMine && built?.ok && built.applied.focusReport?.priorities.length ? (
            <RevealFocus
              report={built.applied.focusReport}
              period={focusPeriod(scheduleStyleOf(answers), plan!.days.length)}
              fit={focusNote}
              {...(scheduleStyleOf(answers) === 'fixed' ? { weekdays: answers.weekdays ?? [] } : {})}
              onApply={(patch) => onChange({ ...answers, ...patch })}
            />
          ) : null}
          {place.restarts && (
            <p className={revealStyles.caveat} data-testid="reveal-restart">
              Your rotation starts again from Day 1. Your logged workouts stay.
            </p>
          )}
          {place.keptNext !== null && (
            <p className={revealStyles.caveat} data-testid="reveal-kept">
              You keep your place: Day {place.keptNext} is next.
            </p>
          )}
          {plan && (
            <ol className={revealStyles.week} data-testid="reveal-week">
              {week.map((w, i) => (
                <li key={`${w.label}-${i}`} className={revealStyles.weekRow} style={{ '--i': i } as CSSProperties}>
                  <span className={`${revealStyles.weekDay} num`}>{w.label}</span>
                  <span className={revealStyles.weekName}>
                    {w.dayName}
                    {/* Round 3: the day's short why (what it adds for the picks), the same line Today's day card says. */}
                    {plan.days[w.dayIndex]?.focusWhy?.[0] && <span className={revealStyles.weekWhy} data-testid="reveal-day-why">{plan.days[w.dayIndex]!.focusWhy![0]}</span>}
                  </span>
                  <span className={`${revealStyles.weekTime} num`}>~{words!.minutes[w.dayIndex]} min</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        {/* B2: the plan already shown is not offered again. */}
        {others.length > 0 && (
          <section className={revealStyles.others} aria-labelledby="reveal-others">
            <h2 id="reveal-others" className={revealStyles.othersTitle}>
              {mine && !isMine ? 'Or go back to your plan' : 'Or pick a curated plan'}
            </h2>
            <div className={`${styles.cards} ${rowStyles.list}`}>
              {mine && !isMine && <ChoiceCard label="Your plan" hint={`Built from your answers · ${mine.daysPerWeek} days a week`} picked={false} onPress={() => setChosenId(mine.id)} flat testId="reveal-plan-mine" />}
              {fits.filter((p) => p.id !== chosenId).map((p) => (
                <ChoiceCard key={p.id} label={p.name} hint={`${p.daysPerWeek} days a week`} picked={p.id === chosenId} onPress={() => setChosenId(p.id)} flat testId={`reveal-plan-${p.id}`} />
              ))}
            </div>
          </section>
        )}
      </main>
      <BottomCTA
        onPress={() => void act()}
        reasonAndNote
        note={STAYS_HERE}
        above={
          error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null
        }
        testId="reveal-cta"
        className={styles.cta}
      >
        {label}
      </BottomCTA>
    </div>
  );
}
