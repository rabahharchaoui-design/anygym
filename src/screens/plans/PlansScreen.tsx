import { Link } from 'react-router-dom';
import { TopBar } from '../../ui/TopBar';
import { useNav } from '../../ui/nav';
import { PLANS, basePlanOf, isGeneratedId, planById } from '../../data/plans';
import { PLACE_TILES } from '../../data/places';
import { getPlanState } from '../../db/planState';
import { savedPlanRows, type SavedPlanRow } from '../../db/savedPlans';
import { PLANS_LIST_FAILED, PLAN_READ_FAILED, savedPlanDetail } from '../../lib/plan/savedPlanWords';
import { useProfile } from '../../hooks/useProfile';
import { useLive } from '../../hooks/useLive';
import { useSchedule } from '../../hooks/useSchedule';
import { registryWords, usePlanRegistry } from '../../hooks/usePlanRegistry';
import { LoadError } from '../../components/LoadError';
import type { Plan } from '../../lib/plans';
import { PlanCard } from './PlanCard';
import { PlanWeek } from './PlanWeek';
import { nextWord, planLine, planWeekRows } from './weekRows';
import { planLink } from './planWords';
import styles from './Plans.module.css';

const count = (n: number) => `${n} ${n === 1 ? 'plan' : 'plans'}`;

/** The saved generated plans that run here, in the order given, with the one in use first when its row is not read yet. */
function yourPlans(rows: readonly SavedPlanRow[], inUse: Plan | undefined): Array<{ plan: Plan; createdAt?: number }> {
  const list = rows.flatMap((r) => {
    const plan = planById(r.id);
    return plan ? [{ plan, createdAt: r.createdAt }] : [];
  });
  return inUse && !list.some((x) => x.plan.id === inUse.id) ? [{ plan: inUse }, ...list] : list;
}

/**
 * The Plan tab (SPEC 8.6, PLAN M6, board 10): "Plan" giant, one small line naming the plan in use,
 * then its days as rows with what is true of each in this pass (the same marks as Today). Under it,
 * where you train and every curated plan, as plain rows. With no plan in use, the lists alone.
 */
export function PlansScreen() {
  const state = useLive(() => getPlanState(), [], { key: 'planState' });
  const profile = useProfile();
  const schedule = useSchedule(true);
  const activeId = state.data?.planId;
  const go = useNav();
  const plan = planById(activeId);
  // Open bug (Dec 10, SPEC 13.1): a plan in use that the saved-plan registry could not read is a failed
  // read, never "no plan": say so with Try again (re-renders when the registry fills), and never "Pick one".
  const registry = usePlanRegistry();
  // The owner's decision 8 (Dec 20): every plan built from their answers stays here to pick again, in
  // use or not (newest first). One the registry could not read is left out; the line above says so.
  const saved = useLive(() => savedPlanRows(), [], { key: 'savedPlanRows' });
  const activeBase = basePlanOf(activeId);
  const mine = yourPlans(saved.data ?? [], isGeneratedId(activeId) ? activeBase : undefined);
  // Issue #49: this list's own read failed: said in its section. While a line above already offers Try
  // again, that one retries this list too, so one failure of the phone's storage is one line.
  const retryList = () => void (saved.error && saved.retry());
  const listFailed = !!saved.error && !state.error && registry.state !== 'failed';
  const unread = !!activeId && !plan && registry.state !== 'ready';
  const sched = schedule.data;
  const flexible = sched?.style !== 'fixed';
  // The week shows once the schedule is read, so a tick or the next mark never appears and moves.
  const rows = plan && state.data && sched ? planWeekRows(plan, state.data, { nextIndex: sched.resolved ? sched.resolved.dayIndex : undefined, flexible, weekDays: sched.weekDays }) : null;
  const viewer = plan ? planLink(`/plans/${basePlanOf(activeId)?.id ?? plan.id}`, activeId) : '/plans';
  return (
    <>
      <TopBar title="Plan" giant>
        <p className={styles.lead} data-testid="plan-line">
          {plan && state.data ? `You're on: ${planLine(plan, state.data.weekIndex, sched?.style === 'fixed' ? profile.data?.intake?.weekdays : undefined)}` : state.ready && !state.error && !unread ? "Pick one. Each day's workout is ready for you." : ' '}
        </p>
      </TopBar>
      {/* Bug hunt Dec 24: the plan in use could not be read: a failed read with Try again, never "Pick one". */}
      {state.error && <LoadError text={PLAN_READ_FAILED} onRetry={() => [state.retry, retryList].forEach((again) => again())} />}
      {registry.state === 'failed' && <LoadError text={registryWords(registry.missing)} onRetry={() => [registry.retry, retryList].forEach((again) => again())} />}
      {plan && rows && <PlanWeek rows={rows} next={nextWord(flexible, !!sched?.restDay)} to={viewer} label={plan.weeks ? `Week ${(state.data?.weekIndex ?? 0) + 1}` : flexible ? 'This rotation' : 'This week'} />}
      {(mine.length > 0 || listFailed) && (
        <section className={styles.section}>
          {/* PLAN 3.5: the plans built from their answers. */}
          <h2 className={styles.sectionTitle}>{mine.length === 1 && !listFailed ? 'Your plan' : 'Your plans'}</h2>
          {listFailed && <LoadError text={PLANS_LIST_FAILED} onRetry={saved.retry} />}
          {mine.length > 0 && (
            <ul className={styles.list}>
              {mine.map(({ plan: p, createdAt }) => (
                <li key={p.id}>
                  <PlanCard plan={p} detail={savedPlanDetail(p, createdAt)} to={planLink(`/plans/${p.id}`, activeBase?.id === p.id ? activeId : undefined)} active={activeBase?.id === p.id} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {PLACE_TILES.length > 0 && (
        <section className={styles.section} aria-labelledby="places-title">
          <h2 id="places-title" className={styles.sectionTitle}>
            Where you train
          </h2>
          <ul className={styles.list}>
            {PLACE_TILES.map(({ place, plans }) => (
              <li key={place.id}>
                <Link
                  to={`/plans/place/${place.id}`}
                  className={`${styles.placeRow} pressable`}
                  data-testid={`place-${place.id}`}
                  aria-label={`${place.label}, ${count(plans.length)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    go(`/plans/place/${place.id}`);
                  }}
                >
                  <span className={styles.placeLabel}>{place.label}</span>
                  <span className={`${styles.placeCount} num`}>{count(plans.length)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>All plans</h2>
        <ul className={styles.list}>
          {PLANS.map((p) => (
            <li key={p.id}>
              <PlanCard plan={p} to={planLink(`/plans/${p.id}`, basePlanOf(activeId)?.id === p.id ? activeId : undefined)} active={basePlanOf(activeId)?.id === p.id} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
