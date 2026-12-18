// PLAN 7.3: one drawn body of Today's "Worked lately" card, its own download (the drawings are about
// 50 KB). FreshMuscles holds its slot at the final size while it loads, so nothing on Today moves.
import { BODIES, type BodyKind, type Region, type View } from '../../lib/bodyArt';
import type { FreshBand } from '../../lib/coach';
import styles from './Fresh.module.css';

export function FreshBody({ body, view, bands }: { body: BodyKind; view: View; bands: Partial<Record<Region, FreshBand>> }) {
  const art = BODIES[body][view];
  return (
    <svg className={styles.svg} viewBox={art.viewBox} focusable="false" data-view={view}>
      <path className={styles.outline} d={art.outline} />
      {art.shapes.map((s) => {
        const band = s.region ? bands[s.region] : undefined;
        const cls = band ? styles[band] : s.tone === 'head' ? styles.skull : styles.rest;
        return (
          <g key={s.slug} className={cls}>
            {s.paths.map((d, i) => (
              <path key={i} d={d} data-region={s.region ?? undefined} data-band={band} />
            ))}
          </g>
        );
      })}
    </svg>
  );
}
