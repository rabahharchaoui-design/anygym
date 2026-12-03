import { useState } from 'react';
import { useBadgesPage } from '../../hooks/useBadgesPage';
import { badgeLabel, badgeName, type BadgeId } from '../../lib/badges';
import type { BadgeEntry } from '../../lib/badges/progress';
import { LoadError } from '../../components/LoadError';
import { Skeleton } from '../../ui/Skeleton';
import { TopBar } from '../../ui/TopBar';
import { BackButton } from '../../ui/BackButton';
import { Sheet } from '../../ui/Sheet';
import { BadgePicture } from '../../ui/badges/BadgePicture';
import { TierText } from '../../ui/badges/TierText';
import styles from './Badges.module.css';

export function BadgesScreen() {
  const [selected, setSelected] = useState<BadgeEntry | null>(null);
  const data = useBadgesPage();
  const owned = new Map(data.data?.owned.map((b) => [b.id, b]));
  const date = (at: number) => new Date(at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  return <>
    <TopBar title="Badges" leading={<BackButton plain to="/settings" label="Back to You" />} />
    {data.error ? <LoadError text="Could not load badges" onRetry={data.retry} /> : !data.ready ? <Skeleton height={320} /> :
      <div className={styles.grid} data-testid="badges-grid">{data.data?.entries.map((entry) => {
        const content = <><BadgePicture id={entry.id} size={64} locked={!entry.earned} /><span className={styles.name}>{badgeName(entry.id)}</span><TierText id={entry.id} /><span className={styles.detail}>{entry.earned ? `Earned ${date(entry.earned.earnedAt)}` : entry.progress}</span>{entry.earned && entry.ladder && <span className={styles.detail}>{entry.progress}</span>}</>;
        return entry.ladder ? <button type="button" className={styles.item} key={entry.id} onClick={() => setSelected(entry)} data-testid={`badge-${entry.id}`}>{content}</button> : <div className={styles.item} key={entry.id} data-testid={`badge-${entry.id}`}>{content}</div>;
      })}</div>}
    <Sheet open={!!selected} onClose={() => setSelected(null)} label="Badge tiers" scroll>
      {selected?.ladder && <div className={styles.ladder}><h2>{badgeName(selected.id)} tiers</h2><p>{selected.progress}</p>{selected.ladder.map((tier) => <p key={tier.id}>{badgeLabel(tier.id)} · {owned.get(tier.id as BadgeId) ? `Earned ${date(owned.get(tier.id as BadgeId)!.earnedAt)}` : 'Locked'}</p>)}</div>}
    </Sheet>
  </>;
}
