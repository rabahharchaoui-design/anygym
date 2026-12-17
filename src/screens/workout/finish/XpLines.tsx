import { useId } from 'react';
import { xpLines } from '../../../lib/xp';
import type { WorkoutXp } from '../../../hooks/useXp';
import sections from './Sections.module.css';
import styles from './Xp.module.css';

/**
 * What earned the workout's XP, in plain words (PLAN 5.2; every line and number is lib/xp's). PLAN
 * FIT1 (orchestrator, Dec 17): the long part of the XP moment moves below the first screen, under the
 * PRs, badges, streak and stamp. The lines run on together ("Workout +100   15 sets +75") so a plain
 * workout still needs no scroll; each line keeps its own words and number.
 */
export function XpLines({ xp }: { xp: WorkoutXp }) {
  const lines = xpLines(xp.events);
  const label = useId();
  if (!lines.length) return null;
  return (
    <section className={sections.section} aria-labelledby={label}>
      <h2 className={sections.sectionLabel} id={label}>
        XP
      </h2>
      <ul className={styles.lines} data-seq="xp" data-testid="finish-xp-lines">
        {lines.map((l) => (
          <li key={l.key} className={styles.line} data-testid="finish-xp-line">
            <span>{l.what}</span>
            <span className="num">{l.xp}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
