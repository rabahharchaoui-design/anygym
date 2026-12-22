// The drawn bar (SPEC 5.3, 5.6, PLAN 2.0d): a premium Olympic bar edge on, colour coded plates with
// no numbers, every plate drawn. Every position and size comes from plateLayout.ts; this file only
// paints and runs the camera zoom. Monolith (PLAN M17): flat, plain fills, no gradient, shadow or texture.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent } from 'motion/react';
import type { PlateColors, Unit } from '../../db/types';
import { formatAmount, formatWeight } from '../../lib/load';
import { paintOf } from '../../lib/plateColors';
import { INSTANT, PLATE, PLATE_OFF, PLATE_ON, PLATE_ZOOM } from '../../ui/motion';

/** Monolith (PLAN M17): the drawing is flat, plain fills in white and greys, no gradient, shadow or texture. */
const FLAT = { shaft: '#C9CDD3', sleeve: '#E8E8EB', collar: '#A4A8AF', hub: '#8C9098', frame: '#2A2C30', frameEdge: '#4A4B52', gap: '#111214' } as const;

import type { BarLayout, PlateRect, Rect, Side } from '../../lib/plateLayout';
import styles from './PlateDiagram.module.css';

/** A plate slides this far (screen px) on and off, at any zoom, so even a thin one is seen moving. */
const SLIDE_PX = 14;

type Props = {
  layout: BarLayout;
  unit: Unit;
  colorMode: PlateColors;
  reduce: boolean;
  outer: number | null;
  onRemove: () => void;
};

/** "45, 45, 25 and 10" */
function andList(items: string[]): string {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : (items[0] ?? '');
}

/** What a screen reader hears: every plate on one side, heaviest first (SPEC 0, PLAN 2.0d). */
export function barLabel(perSide: readonly number[], unit: Unit, horn: boolean): string {
  const what = horn ? 'Machine horn' : 'Barbell';
  if (!perSide.length) return `${what}, ${horn ? 'no plates' : 'empty'}`;
  const list = andList([...perSide].sort((a, b) => b - a).map(formatAmount));
  return `${what}. ${horn ? 'Plates' : 'Each side'}: ${list} ${unit}`;
}

const sceneTransform = (z: number, cx: number, cy: number) => `translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`;

export function BarSvg({ layout, unit, colorMode, reduce, outer, onRemove }: Props) {
  const { width, height, sleeves, shoulders, caps, shaft, plates, sides, frame, zoom, cx, cy, hits } = layout;
  const horn = !!frame;
  // A side pressed right now: a soft light flash under the finger, within the first frame.
  const [pressed, setPressed] = useState<Side | null>(null);

  // The camera: two motion values (zoom and its anchor) drive the scene's transform and spring
  // together, so the empty close up pulls back AND centres in one move when the first plate goes on.
  const scene = useRef<SVGGElement>(null);
  const z = useMotionValue(zoom);
  const ax = useMotionValue(cx);
  const cyRef = useRef(cy);
  cyRef.current = cy;
  const paint = () => scene.current?.setAttribute('transform', sceneTransform(z.get(), ax.get(), cyRef.current));
  useMotionValueEvent(z, 'change', paint);
  useMotionValueEvent(ax, 'change', paint);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduce) {
      // Reduced motion: the camera cuts; the picture crossfades (PlateDiagram overlays the old one).
      z.jump(zoom);
      ax.jump(cx);
      paint();
      return;
    }
    const a1 = animate(z, zoom, PLATE_ZOOM);
    const a2 = animate(ax, cx, PLATE_ZOOM);
    return () => {
      a1.stop();
      a2.stop();
    };
  }, [zoom, cx, reduce, z, ax]);
  useLayoutEffect(paint, [cy]);

  // Every plate of a size gets a stable key (its nth occurrence), so a heavier plate added later
  // slides in at its place while lighter ones glide outward.
  const seen = new Map<string, number>();
  const keyed = plates.map((p) => {
    const k = `${p.side}-${p.weight}`;
    const n = seen.get(k) ?? 0;
    seen.set(k, n + 1);
    return { p, key: `${k}-${n}` };
  });
  const removeLabel = outer === null ? undefined : `Remove outermost ${formatWeight(outer, unit)} plate`;
  const perSide = plates.filter((p) => p.side === 'right').map((p) => p.weight);

  return (
    <svg
      className={styles.svg}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      data-testid="plate-svg"
      data-zoom={zoom.toFixed(4)}
      data-thin={layout.thin.toFixed(4)}
      data-cropped={layout.cropped || undefined}
      data-reduce={reduce || undefined}
      role="img"
      aria-label={barLabel(perSide, unit, horn)}
    >

      <g ref={scene} transform={sceneTransform(z.get(), ax.get(), cy)} data-scene="" aria-hidden="true">
        {frame ? (
          <rect {...frame} data-bar-part="frame" rx={Math.min(6, frame.width / 4)} fill={FLAT.frame} stroke={FLAT.frameEdge} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ) : (
          <g>
            <rect {...shaft} fill={FLAT.shaft} data-bar-part="shaft" />
          </g>
        )}
        {sides.map((side) => (
          <g key={side}>
            <rect {...sleeves[side]} fill={FLAT.sleeve} data-bar-part="sleeve" data-side={side} />
            <Flange rect={shoulders[side]} side={side} fill={FLAT.collar} />
            <rect {...caps[side]} rx={Math.min(1.5, caps[side].width / 2)} fill={FLAT.collar} data-bar-part="cap" data-side={side} />
          </g>
        ))}

        {sides.map((side) => (
          <g key={side} className={styles.plates} aria-hidden="true">
            <AnimatePresence initial={false}>
              {keyed
                .filter(({ p }) => p.side === side)
                .map(({ p, key }, i, all) => (
                  <Plate key={key} plate={p} sleeve={sleeves[side]} colorMode={colorMode} reduce={reduce} zoom={zoom} outermost={i === all.length - 1} />
                ))}
            </AnimatePresence>
          </g>
        ))}
      </g>

      {/* Tap anywhere on a side, from the sleeve out: the outermost pair comes off (PLAN 2.0d). */}
      {sides.map((side) => {
        const hit = hits[side];
        if (!hit) return null;
        return (
          <g
            key={side}
            className={styles.side}
            role={outer === null ? undefined : 'button'}
            tabIndex={outer === null ? undefined : 0}
            aria-label={removeLabel}
            data-testid={`remove-${side}`}
            // Its own press is the wash below; the shared 0.97 press would scale an SVG group from the
            // drawing's corner and slide the hit area from under the finger (no click on release).
            data-no-press
            data-pressed={(pressed === side && outer !== null) || undefined}
            onClick={onRemove}
            onPointerDown={(e) => e.button === 0 && setPressed(side)}
            onPointerUp={() => setPressed(null)}
            onPointerLeave={() => setPressed(null)}
            onPointerCancel={() => setPressed(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onRemove();
              }
            }}
          >
            <rect {...hit} fill="transparent" />
            {/* The press: a soft light wash over the side, shown within one frame. */}
            <rect x={hit.x + 2} y={2} width={Math.max(0, hit.width - 4)} height={Math.max(0, height - 4)} rx={4} className={styles.flash} />
          </g>
        );
      })}
    </svg>
  );
}

/** Inner collar: a raised flange where the shaft meets the sleeve, with a lip toward the plates. */
function Flange({ rect, side, fill }: { rect: Rect; side: Side; fill: string }) {
  if (!rect.width) return null;
  const lip = Math.max(1, rect.width * 0.28);
  const lipX = side === 'right' ? rect.x + rect.width - lip : rect.x;
  return (
    <g>
      <rect {...rect} rx={Math.min(1.5, rect.width / 3)} fill={fill} />
      <rect x={lipX} y={rect.y - 1} width={lip} height={rect.height + 2} rx={0.8} fill={fill} />
    </g>
  );
}

type PlateProps = {
  plate: PlateRect;
  sleeve: Rect;
  colorMode: PlateColors;
  reduce: boolean;
  /** The camera's zoom now: slides are a set distance on screen at any zoom. */
  zoom: number;
  /** The last plate on the side: the sleeve comes out of its outer face (a hub ring there only). */
  outermost: boolean;
};

/**
 * One plate edge on, no number: the colour coded rim with a lit top edge, shading toward the
 * floor and rounded faces. The plates hide the sleeve; only the outermost shows the steel hub where
 * the sleeve comes out. Dark plates (black, the grays, every black iron plate) wear a 1 px light
 * edge so they never sink into the sheet. Black iron mode keeps the rubber body and shows the
 * plate's colour as a band around the rim.
 */
function Plate({ plate, sleeve, colorMode, reduce, zoom, outermost }: PlateProps) {
  // The user's "Colored plates" setting: the competition colours as flat fills. Otherwise (Monolith's
  // one accent rule) white and greys, the plate's size telling them apart.
  const paint = paintOf(plate.color, colorMode);
  const fill = paint.fill;
  const { width: w, height: h, y } = plate;
  // Slides on from just outward of its place, and off the same way, by SLIDE_PX on screen.
  const out = (plate.side === 'right' ? 1 : -1) * (SLIDE_PX / Math.max(zoom, 1e-6));
  // Reduced motion: no slide; the whole picture crossfades (PlateDiagram overlays the old drawing).
  const from = reduce ? { x: plate.x, opacity: 1 } : { x: plate.x + out, opacity: 1 };
  // M19e: it stops 2 px (on screen) short of its place, then settles in.
  const settle = (plate.side === 'right' ? 1 : -1) * (PLATE.settlePx / Math.max(zoom, 1e-6));
  const rx = Math.min(w * 0.38, 2.4);
  const cy = y + h / 2;
  const edge = paint.edge;
  // The hub ring on the outer face: a little proud of the plate, a bit fatter than the sleeve.
  const hubW = Math.max(1.2, Math.min(w * 0.35, sleeve.height * 0.45));
  const hubH = Math.min(h * 0.5, sleeve.height * 1.45);
  const hubX = plate.side === 'right' ? w - hubW * 0.55 : -hubW * 0.45;
  return (
    <motion.g
      data-plate=""
      data-side={plate.side}
      data-weight={plate.weight}
      data-color={plate.color}
      data-index={plate.index}
      initial={from}
      animate={reduce ? { x: plate.x, opacity: 1 } : { x: [plate.x + out, plate.x + settle, plate.x], opacity: 1 }}
      exit={reduce ? { opacity: 0, transition: INSTANT } : { x: plate.x + out, opacity: 0, transition: PLATE_OFF }}
      transition={reduce ? INSTANT : PLATE_ON}
    >
      {/* Monolith (PLAN M17): flat, one plain fill, no light, no shade. */}
      <rect x={0} y={y} width={w} height={h} rx={rx} fill={fill} />
      {/* A hairline in the page colour where the plate meets the next one, so touching plates read apart. */}
      <rect x={w - Math.min(0.6, w * 0.1)} y={y} width={Math.min(0.6, w * 0.1)} height={h} fill={FLAT.gap} />
      {/* Dark plates: a 1 px light edge (on screen, at any zoom). */}
      {edge && <rect x={0.25} y={y + 0.25} width={Math.max(0, w - 0.5)} height={Math.max(0, h - 0.5)} rx={rx} fill="none" stroke={edge} strokeWidth={1} strokeOpacity={0.9} vectorEffect="non-scaling-stroke" data-edge="" />}
      {/* The steel hub where the sleeve comes out of the outermost plate. */}
      {outermost && <rect x={hubX} y={cy - hubH / 2} width={hubW} height={hubH} rx={Math.min(1, hubW * 0.3)} fill={FLAT.hub} data-hub="" />}
    </motion.g>
  );
}
