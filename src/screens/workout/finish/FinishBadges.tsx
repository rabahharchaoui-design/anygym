import { badgeLabel, badgeName, finishBadges, type BadgeId } from '../../../lib/badges';
import { BadgePicture } from '../../../ui/badges/BadgePicture';
import { TierText } from '../../../ui/badges/TierText';
import styles from './Awards.module.css';
import sections from './Sections.module.css';

/**
 * New badges (docs/finish-celebration.md Sequence 6): only the ones this workout just earned and
 * stored (db/badges.ts), one per tiered family, at most 3 then "+N more". Each springs in once its
 * picture has decoded, with one ice ring pulse behind it and one light haptic (playSequence). The tier
 * text sits next to the badge, never on it.
 * PLAN FIT1: `compact` (the workout finish screen, a glance screen) draws the pictures at 64 pt, the
 * Badges grid's size, with the section label beside the art above the first name, so the new badge is
 * on the first screen; the run summary keeps 96 pt.
 */
export function FinishBadges({ earned, compact = false }: { earned: readonly BadgeId[]; compact?: boolean }) {
  const size = compact ? 64 : 96;
  const { shown, more } = finishBadges(earned);
  if (!shown.length) return null;
  return (
    <section className={`${sections.section} ${compact ? styles.compact : ''}`} aria-label="New badges">
      <h2 className={sections.sectionLabel}>{shown.length + more === 1 ? 'New badge' : 'New badges'}</h2>
      <ul className={styles.badgeList} data-compact={compact || undefined}>
        {shown.map((id) => (
            <li key={id} className={styles.badge} data-testid="finish-badge" data-badge-id={id} aria-label={badgeLabel(id)}>
              <span className={styles.badgeArt}>
                <span className={styles.pulse} data-round="ok" data-seq="pulse" aria-hidden="true" />
                <span className={styles.badgeSpring} data-seq="badge" data-wait="">
                  <BadgePicture id={id} size={size} />
                </span>
              </span>
              <span className={styles.badgeWords} data-seq="badge-words" aria-hidden="true">
                <span className={styles.badgeName}>{badgeName(id)}</span>
                <TierText id={id} />
              </span>
            </li>
        ))}
      </ul>
      {more > 0 ? (
        <p className={styles.more} data-seq="more" data-testid="finish-badges-more">
          +{more} more
        </p>
      ) : null}
    </section>
  );
}
