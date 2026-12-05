// The rest clock at the top right of the exercise view (board 02, PLAN M17): the time left in ice
// blue while a rest runs. The rest bar at the bottom keeps its controls (−15, +15, Skip).
import { useNow } from '../../hooks/useNow';
import { isRestDone, remainingSec, type Rest } from '../../lib/rest';
import { formatElapsed } from '../../lib/timer';
import styles from './ExerciseHead.module.css';

export function RestClock({ rest }: { rest: Rest }) {
  const now = useNow(250);
  if (isRestDone(rest, now)) return null;
  return (
    <span className={`${styles.restClock} num`} data-testid="rest-clock-top" role="timer" aria-label={`Rest ${formatElapsed(remainingSec(rest, now))} left`}>
      {formatElapsed(remainingSec(rest, now))}
    </span>
  );
}
