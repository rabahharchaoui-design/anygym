import { useLayoutEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useReducedMotionLive } from '../../../ui/useReducedMotionLive';
import { holdTransition, transitionRunning, useNav } from '../../../ui/nav';
import { Skeleton } from '../../../ui/Skeleton';
import { BigMoment } from '../../../ui/celebrate';
import { LoadError } from '../../../components/LoadError';
import { ChangeDaySheet } from '../../today/ChangeDaySheet';
import { setCount } from '../../history/historyWords';
import { CityStamp } from './CityStamp';
import { Confetti } from './Confetti';
import { ExerciseList } from './ExerciseList';
import { FinishBadges } from './FinishBadges';
import { FinishBar } from './FinishBar';
import { FinishHero } from './FinishHero';
import { PrRows } from './PrRows';
import { StreakLine } from './StreakLine';
import { useFinishData } from './useFinishData';
import { useFinishShare } from './useFinishShare';
import { useFinishXp, useLevelBig } from './useFinishXp';
import { useSequence } from './useSequence';
import { WeekRing } from './WeekRing';
import { XpLines } from './XpLines';
import { XpSection } from './XpSection';
import styles from './Finish.module.css';
// PLAN 5.3: the save's award with the gym rules, reached through this file's download (useFinish).
export { awardSaved } from '../../../hooks/finishAward';

/**
 * The finish screen as the celebration (PLAN M18b, docs/finish-celebration.md; SPEC 17, 21.1): about
 * 2.5 s, once per workout. Flat confetti from "Nice work.", the stacked numbers counting up, the
 * weekly ring, new PRs, the streak beside the flame, new badges springing in, the city stamp; a tap
 * anywhere lands on the end state. Every number is the logic's (db/finishEarned.ts): a section with
 * nothing true to say is not drawn, so a plain workout is a quiet screen. Below: the exercises
 * (collapsible). Pinned: Done (back to Today, where "Workout saved" offers Undo), Share, Next up.
 * PLAN FIT1 (G, Dec 17): a glance screen. The first screen, with no scroll, holds the headline, Total
 * lifted, Sets and Time beside the week ring, the XP gain with its level and bar, then the new badges
 * and the PR rows (compact; the badges first so a second PR row is what moves below the fold); the long parts (more PR rows, the streak, the stamp, what earned the XP,
 * the exercises, closed by default) follow on the same page. tests/finish-fit-fit1.spec.ts holds it.
 */
export function FinishScreen() {
  const { sessionId = '' } = useParams();
  const go = useNav();
  const reduce = useReducedMotionLive();
  const root = useRef<HTMLElement>(null);
  // Arriving inside a view transition (the push from the workout): the snapshot waits for the read,
  // then the celebration plays once the push has landed (useSequence).
  const [sliding] = useState(transitionRunning);
  const release = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    if (sliding) release.current = holdTransition();
    return () => release.current?.();
  }, [sliding]);
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(false);
  const data = useFinishData(sessionId);
  const { detail, d, earned } = data;
  const ready = !!d && !!earned;
  // PLAN 5.2: the XP read waits a moment so it can join the celebration, never longer.
  const { xp, settled: xpSettled } = useFinishXp(sessionId);
  const { phase, skip } = useSequence(root, sessionId, ready && xpSettled, reduce);
  const level = useLevelBig(sessionId, phase, xp?.levelUp);
  const share = useFinishShare(earned, root, phase === 'end', sessionId);
  useLayoutEffect(() => {
    if (phase !== 'pending' || detail.error) release.current?.();
  }, [phase, detail.error]);

  if (detail.ready && !detail.error && !d) return <Navigate to="/" replace />;

  const done = () => {
    if (saving) return;
    setSaving(true);
    go('/', { kind: 'fade', replace: true, state: earned ? { toast: `Workout saved · ${setCount(earned.sets)}`, undo: { sessionId } } : null });
  };
  const playing = phase === 'play';
  const city = earned?.newCity && earned.savedAt !== null ? earned.newCity : null;

  return (
    <div className={styles.screen}>
      <main ref={root} className={styles.main} aria-label="Workout done" data-phase={phase} data-testid="finish-screen" onClick={playing ? skip : undefined}>
        {detail.error ? <LoadError text="Could not load this workout" onRetry={detail.retry} /> : null}
        {!d || !earned ? (
          !detail.error && <Skeleton height={240} />
        ) : (
          <>
            <FinishHero session={d.session} earned={earned} progress={data.progress} started={data.started} counting={playing} burst={playing ? <Confetti width={window.innerWidth} height={window.innerHeight} /> : null} aside={earned.week.count > 0 ? <WeekRing week={earned.week} /> : null} />
            {xp ? <XpSection sessionId={sessionId} xp={xp} counting={playing} /> : null}
            <FinishBadges earned={earned.badges.map((b) => b.id)} compact />
            <PrRows prs={earned.prs} />
            <StreakLine weeks={earned.streakWeeks} />
            {city ? <CityStamp city={city} date={new Date(earned.savedAt!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()} /> : null}
            {xp ? <XpLines xp={xp} /> : null}
            <ExerciseList session={d.session} sets={d.sets} plannedOf={data.plannedOf} />
          </>
        )}
      </main>
      <FinishBar data={data} ready={ready && !detail.error} canDone={ready || !!detail.error} saving={saving} onDone={done} onChange={() => setChanging(true)} onShare={() => void share.share()} shareNote={share.note} />
      {level.big ? <BigMoment moment={level.big} reduce={reduce} onDone={level.onDone} /> : null}
      {data.livePlan && data.state && data.nextDay && (
        <ChangeDaySheet
          open={changing}
          onClose={() => setChanging(false)}
          plan={data.livePlan}
          state={data.state}
          onPick={(i) => {
            setChanging(false);
            void data.pickNext(i);
          }}
          title="Which day next?"
        />
      )}
    </div>
  );
}
