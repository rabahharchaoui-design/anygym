import { useState } from 'react';
import { badgeArt, badgeName, type BadgeId } from '../../lib/badges';
import styles from './BadgePicture.module.css';

type Props = { id: BadgeId; size: 96 | 64; className?: string };

/**
 * An earned M18 badge's final picture (PLAN M18b; public/badges, the 512 file for the 96 and 64 pt
 * slots, never upscaled). It is not in the offline precache (PLAN R4): it loads when shown, and the
 * finish sequence waits for it to decode. When it cannot load (offline, never cached) the badge's
 * name shows in type in the same square, never a broken image. M18d owns the art polish.
 */
export function BadgePicture({ id, size, className }: Props) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={`${styles.slot} ${className ?? ''}`} style={{ width: size, height: size }} data-badge={id} data-state={failed ? 'words' : 'art'}>
      {failed ? (
        <span className={styles.words}>{badgeName(id)}</span>
      ) : (
        <img className={styles.img} src={`${import.meta.env.BASE_URL}${badgeArt(id)}`} width={size} height={size} alt="" decoding="async" draggable={false} onError={() => setFailed(true)} />
      )}
    </span>
  );
}
