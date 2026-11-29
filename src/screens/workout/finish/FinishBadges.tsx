import { badgeLabel, badgeName, finishBadges, tierText, type BadgeId } from '../../../lib/badges';
import { BadgePicture } from '../../../ui/badges/BadgePicture';
import styles from './Awards.module.css';
import sections from './Sections.module.css';

/**
 * New badges (docs/finish-celebration.md Sequence 6): only the ones this workout just earned and
 * stored (db/badges.ts), one per tiered family, at most 3 then "+N more". Each springs in once its
 * picture has decoded, with one ice ring pulse behind it and one light haptic (playSequence). The tier
 * text sits next to the badge, never on it.
 */
export function FinishBadges({ earned }: { earned: readonly BadgeId[] }) {
  const { shown, more } = finishBadges(earned);
  if (!shown.length) return null;
  return (
    <section className={sections.section} aria-label="New badges">
      <h2 className={sections.sectionLabel}>{shown.length + more === 1 ? 'New badge' : 'New badges'}</h2>
      <ul className={styles.badgeList}>
        {shown.map((id) => {
          const tier = tierText(id);
          return (
            <li key={id} className={styles.badge} data-testid="finish-badge" data-badge-id={id} aria-label={badgeLabel(id)}>
              <span className={styles.badgeArt}>
                <span className={styles.pulse} data-round="ok" data-seq="pulse" aria-hidden="true" />
                <span className={styles.badgeSpring} data-seq="badge" data-wait="">
                  <BadgePicture id={id} size={96} />
                </span>
              </span>
              <span className={styles.badgeWords} data-seq="badge-words" aria-hidden="true">
                <span className={styles.badgeName}>{badgeName(id)}</span>
                {tier ? (
                  <span className={`${styles.tier} num`}>
                    {tier.value} <span className={styles.tierUnit}>{tier.unit}</span>
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {more > 0 ? (
        <p className={styles.more} data-seq="more" data-testid="finish-badges-more">
          +{more} more
        </p>
      ) : null}
    </section>
  );
}
