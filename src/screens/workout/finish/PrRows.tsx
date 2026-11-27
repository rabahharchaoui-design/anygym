import { ChevronUp } from 'lucide-react';
import type { PrRow } from '../../../lib/prRows';
import styles from './Sections.module.css';

/**
 * New PRs (docs/finish-celebration.md Sequence 4): one row per lift with a new record, from the one
 * record rule (lib/prRows over lib/records): an ice blue bar at the left, the lift's name, the new
 * set in huge type and a small up chevron with what it added ("+10 lb") when one number says it.
 */
export function PrRows({ prs }: { prs: readonly PrRow[] }) {
  if (!prs.length) return null;
  return (
    <section className={styles.section} aria-label="New PRs">
      <h2 className={styles.sectionLabel}>{prs.length === 1 ? 'New PR' : 'New PRs'}</h2>
      <ul className={styles.prList}>
        {prs.map((p) => {
          const r = p.record;
          const hero = r.heaviest?.weight ?? r.setText;
          const plus = r.heaviest?.plus ?? r.plus;
          return (
            <li key={p.exerciseId} className={styles.pr} data-seq="pr" data-testid="finish-pr">
              <span className={styles.prName}>{p.name}</span>
              <span className={`${styles.prHero} num`}>{hero}</span>
              <span className={`${styles.prMore} num`}>
                {plus ? (
                  <span className={styles.prPlus} data-testid="finish-pr-plus">
                    <ChevronUp aria-hidden="true" width={16} height={16} strokeWidth={3} />
                    {plus}
                  </span>
                ) : (
                  <ChevronUp className={styles.prPlus} aria-hidden="true" width={16} height={16} strokeWidth={3} />
                )}
                <span className={styles.prWords}>{r.heaviest?.text ?? r.text}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
