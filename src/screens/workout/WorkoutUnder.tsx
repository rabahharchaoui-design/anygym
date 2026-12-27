import { useState } from 'react';
import { useNow } from '../../hooks/useNow';
import { loadRest } from '../../lib/rest';
import { DayList } from './DayList';
import { ExerciseView } from './ExerciseView';
import { groupNextOf } from './groupNext';
import { useWorkout } from './useWorkout';
import { WorkoutDock } from './WorkoutDock';
import { WorkoutHeader } from './WorkoutHeader';
import styles from './Workout.module.css';

const NONE: ReadonlySet<string> = new Set();
const nothing = () => undefined;

/**
 * The workout as Back will show it, still, under an edge swipe from a screen it sent the person to (a gym's
 * equipment, opened from a picker with no rack). Only drawn while the finger is down: it is never the workout
 * itself, so nothing here logs, navigates, speaks or answers a tap. `path`: "/workout/<id>" or "/workout/<id>/<exercise>".
 */
export function WorkoutUnder({ path }: { path: string }) {
  const [, , sessionId = '', sub = ''] = path.split('/');
  const w = useWorkout(sessionId, NONE);
  const now = useNow(1000);
  const [rest] = useState(() => loadRest(sessionId));
  const order = w.entries.map((e) => e.exerciseId);
  const at = sub ? order.indexOf(decodeURIComponent(sub)) : -1;
  const exerciseId = at === -1 ? null : order[at]!;
  if (!w.ready || w.error || w.sessionMissing) return null;
  const pairNext = exerciseId ? groupNextOf(w.entries, w.done, exerciseId) : undefined;
  return (
    <div className={styles.screen} data-workout-screen data-resting={rest ? true : undefined} data-pair={pairNext ? true : undefined}>
      <WorkoutHeader w={w} now={now} exerciseId={exerciseId} go={nothing} onBack={nothing} onFinish={nothing} />
      <div className={styles.stage}>
        <div className={styles.view}>
          {exerciseId ? (
            <ExerciseView still w={w} sessionId={sessionId} exerciseId={exerciseId} onLogged={nothing} onEditSet={nothing} onAskLoadType={nothing} onMenu={nothing} onSwipeNext={nothing} onNotice={nothing} onRemoveSet={nothing} onUndoable={nothing} position={{ n: at + 1, of: order.length }} rest={rest} />
          ) : (
            <DayList w={w} heroId={null} onOpen={nothing} onAdd={nothing} still />
          )}
        </div>
      </div>
      <WorkoutDock still chip={null} reduce onChipHold={nothing} onChipRelease={nothing} onChipOpen={nothing} pairNext={pairNext ? { exerciseId: pairNext.exerciseId, name: pairNext.name, circuit: (w.entryOf(exerciseId!)?.pairSize ?? 2) > 2 } : null} onPairNext={nothing} rest={rest} onRest={nothing} />
    </div>
  );
}
