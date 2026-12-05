// The body pair on the exercise info page (PLAN M17): what the old muscle card under the set table did
// (tap a muscle for its exercises, PLAN 2.2c) stays one tap away. Its own chunk (the body maps).
import type { MuscleMapData } from '../../lib/muscles';
import { MusclePair } from '../muscles/MuscleMap';
import styles from './ExerciseInfo.module.css';

export default function InfoMuscles({ data }: { data: MuscleMapData }) {
  return (
    <section className={styles.bodies} aria-label="Muscles" data-testid="muscle-card">
      <MusclePair data={data} exercises />
    </section>
  );
}
