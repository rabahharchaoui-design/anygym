import { useState } from 'react';
import { badgeArt, badgeName, type BadgeId } from '../../lib/badges';
import { useCachedArt } from '../useCachedArt';
import styles from './BadgePicture.module.css';

type Props = { id: BadgeId; size: 96 | 64; className?: string; locked?: boolean };

/**
 * An M18 badge's final picture (PLAN M18b; public/badges, the 512 file for the 96 and 64 pt
 * slots, never upscaled; the -locked file for a badge not earned, never a CSS grayscale). It is not in
 * the offline precache (PLAN R4): it is kept as it is shown (the badge-art cache) and the badges a
 * workout could earn are saved ahead while it is open (PLAN M18d, hooks/useWarmBadgeArt), and the
 * finish sequence waits for it to decode. When it cannot load (offline, never cached) a flat titanium
 * square (the Monolith square cut) fills the slot (a locked badge's square in the dim locked tone, so it never
 * looks earned: PLAN M18d), never a broken image or layout shift. The badge's name stands beside
 * it on both screens, so the square only carries the name as its accessible name (role img); offline a picture the phone never kept
 * is not even asked for (ui/useCachedArt).
 */
export function BadgePicture({ id, size, className, locked = false }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const src = useCachedArt(`${import.meta.env.BASE_URL}${badgeArt(id, locked)}`);
  const failed = src === null || (src !== 'wait' && src === failedUrl);
  return (
    <span className={`${styles.slot} ${className ?? ''}`} style={{ width: size, height: size }} data-badge={id} data-state={failed ? 'words' : 'art'} data-locked={locked || undefined}>
      {failed ? (
        <span className={styles.fallback} role="img" aria-label={badgeName(id)} />
      ) : src === 'wait' ? null : (
        <img className={styles.img} src={src} width={size} height={size} alt="" decoding="async" draggable={false} onError={() => setFailedUrl(src)} />
      )}
    </span>
  );
}
