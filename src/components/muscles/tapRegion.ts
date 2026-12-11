import type { Region } from '../../lib/bodyArt';
import { nearestRegion, type Piece } from '../../lib/muscleTap';

/**
 * The muscle a tap on a drawing means: the piece under the finger when there is one (the drawing's
 * exact shape), else the nearest piece within a finger's width (lib/muscleTap.ts), else none.
 * `stage` holds the drawing; only its muscle pieces (`[data-region]`) count.
 */
export function regionAtTap(stage: Element, target: Element, x: number, y: number): Region | null {
  const hit = target.closest('svg [data-region]');
  if (hit && stage.contains(hit)) return hit.getAttribute('data-region') as Region;
  const pieces: Piece<Region>[] = [];
  for (const el of Array.from(stage.querySelectorAll('svg [data-region]'))) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    pieces.push({ region: el.getAttribute('data-region') as Region, box: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } });
  }
  return nearestRegion({ x, y }, pieces);
}
