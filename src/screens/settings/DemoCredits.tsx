// PLAN D1: Settings, About credits every demo picture that is not from free-exercise-db: the
// exercise, the source's title, author and site, what was changed, and two links (the source and
// its licence), as CC BY asks. The words come from src/data/demoCredits.json (lib/demoCredits.ts),
// so a later batch only adds entries there.
import { DEMO_CREDIT_LINES } from '../../data/demoCreditLines';
import styles from './DemoCredits.module.css';

export function DemoCredits({ className = '' }: { className?: string }) {
  if (DEMO_CREDIT_LINES.length === 0) return null;
  return (
    <div className={`${className} ${styles.credits}`} data-testid="demo-credits">
      <p className={styles.lead}>Some exercise photos come from other creators:</p>
      <ul className={styles.list}>
        {DEMO_CREDIT_LINES.map((l) => (
          <li key={l.id} className={styles.item} data-testid={`demo-credit-${l.id}`}>
            <span className={styles.exercise}>{l.exercise}</span>
            <span className={styles.text}>
              {l.lead} &ldquo;{l.title}&rdquo; {l.by} {l.changes}
            </span>
            <span className={styles.links}>
              <a className={`${styles.link} pressable`} href={l.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`Source: ${l.title}`}>
                Source
              </a>
              <a className={`${styles.link} pressable`} href={l.licenseUrl} target="_blank" rel="noopener noreferrer" aria-label={`License: ${l.license}`}>
                License: {l.license}
              </a>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
