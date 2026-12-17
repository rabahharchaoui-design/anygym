// An exercise name that opens its History, Charts and Records (PLAN 7.1): one tap from a History workout.
import { Link } from 'react-router-dom';
import { useNav } from '../../../ui/nav';
import type { LiftLinkState } from './ExerciseHistory';
import own from './Lift.module.css';

export function LiftLink({ exerciseId, name, back }: { exerciseId: string; name: string; back: string }) {
  const go = useNav();
  const to = `/history/exercise/${encodeURIComponent(exerciseId)}`;
  const state: LiftLinkState = { back, backLabel: 'Back to workout', name };
  return (
    <Link
      to={to}
      state={state}
      className={`${own.sessionLink} pressable`}
      aria-label={`${name}, history and records`}
      data-testid="history-lift-link"
      onClick={(e) => {
        e.preventDefault();
        go(to, { state });
      }}
    >
      {name}
    </Link>
  );
}
