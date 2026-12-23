import { coverageWords, type MuscleMapData } from '../../../lib/muscles';
import { MiniMusclePair } from '../../../components/muscles/MuscleMap';
import styles from './Builder.module.css';

// PLAN Q8: the swipe builder's live time meter and coverage map. Every number comes from
// useQuickBuilder (the one estimator, the fill share); this only draws them. The map is the shared
// mini map of what is kept, in a slot of its own size so nothing moves when it first shows.

type Props = { minutes: number; budget: number; share: number; meta: string; coverage: MuscleMapData | null };

export function TimeMeter({ minutes, budget, share, meta, coverage }: Props) {
  // The mini map is hidden from VoiceOver; its slot carries the same coverage in words (minors 4).
  const words = coverageWords(coverage);
  return (
    <section className={styles.meterRow} aria-label="Your workout so far">
      <div className={styles.meter} data-testid="builder-meter" role="meter" aria-valuemin={0} aria-valuemax={budget} aria-valuenow={minutes} aria-valuetext={`${minutes} of ${budget} minutes`} data-minutes={minutes}>
        <p className={styles.meterLine}>
          <span className={`${styles.meterNow} num`} data-testid="builder-minutes">
            {minutes}
          </span>
          <span className={`${styles.meterOf} num`}>of {budget} min</span>
        </p>
        <span className={styles.track} aria-hidden="true">
          <span className={styles.fill} style={{ ['--share' as string]: share }} data-testid="builder-fill" />
        </span>
        <p className={`${styles.meterMeta} num`} data-testid="builder-meta">
          {minutes > 0 ? meta : 'Nothing added yet'}
        </p>
      </div>
      <div className={styles.map} data-testid="builder-map" role={words ? 'img' : undefined} aria-label={words ?? undefined} data-lit={coverage ? Object.keys(coverage.shading).sort().join(' ') : ''}>
        <MiniMusclePair data={coverage} />
      </div>
    </section>
  );
}
