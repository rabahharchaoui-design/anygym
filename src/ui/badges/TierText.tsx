import { tierText, type BadgeId } from '../../lib/badges';
import styles from './TierText.module.css';

/**
 * The tier text of a tiered badge ("10 workouts", "1k lb"): flat white tabular figures with the unit
 * in titanium. It sits next to the badge, never on it, and is the one copy for the finish screen and
 * the Badges page (docs/finish-celebration.md). Nothing for a badge without tiers.
 */
export function TierText({ id }: { id: BadgeId }) {
  const tier = tierText(id);
  if (!tier) return null;
  return (
    <span className={`${styles.tier} num`}>
      <span className={styles.value}>{tier.value}</span> <span className={styles.unit}>{tier.unit}</span>
    </span>
  );
}
