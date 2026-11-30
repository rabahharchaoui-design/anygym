import { useState, type CSSProperties } from 'react';
import { useCachedArt } from '../../../ui/useCachedArt';
import styles from './Awards.module.css';

/** Pluto's square cut ice stamp and its bands (public/art-manifest.json stamps, stamp-rounded-rect-ice.png). */
const STAMP = { file: 'stamps/stamp-rounded-rect-ice.png', city: { x: 0.216797, y: 0.40918, w: 0.566406, h: 0.109863 }, date: { x: 0.330078, y: 0.536621, w: 0.339844, h: 0.054688 } } as const;

const band = (b: { x: number; y: number; w: number; h: number }) => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }) as CSSProperties;

/**
 * The city stamp (docs/finish-celebration.md Sequence 8): a workout in a town the app has never seen
 * the lifter train or run in (the new-city rule over the gym's town, never the phone's location)
 * gets the passport stamp, thunking in rotated -8 degrees. The city in caps is the main text, bigger
 * than the date, shrunk to fit its band (CITY TEXT ON STAMPS). This is the slot M19f grows into the
 * full stamp slam (ink bleed, the ring pulse, the zoom to the passport); stamps are for cities only.
 */
export function CityStamp({ city, date }: { city: string; date: string }) {
  const [loaded, setArt] = useState(true);
  const src = useCachedArt(`${import.meta.env.BASE_URL}${STAMP.file}`);
  const art = loaded && src !== null;
  const caps = city.toUpperCase();
  return (
    <section className={styles.stampSection} aria-label={`New city: ${city}`} data-testid="finish-stamp">
      <div className={styles.stamp} data-seq="stamp" data-art={art || undefined}>
        {art && src !== 'wait' ? <img className={styles.stampArt} src={src!} alt="" width={168} height={168} decoding="async" draggable={false} onError={() => setArt(false)} /> : null}
        <span className={styles.stampBand} style={{ ...band(STAMP.city), '--n': Math.max(4, caps.length) } as CSSProperties}>
          <span className={styles.stampCity} data-testid="finish-stamp-city">
            {caps}
          </span>
        </span>
        <span className={styles.stampBand} style={{ ...band(STAMP.date), '--n': Math.max(6, date.length) } as CSSProperties}>
          <span className={styles.stampDate}>{date}</span>
        </span>
      </div>
      <p className={styles.stampWords}>First workout in {city}</p>
    </section>
  );
}
