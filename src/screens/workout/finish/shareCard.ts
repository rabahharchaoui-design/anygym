// The workout's share image (PLAN M18b, docs/finish-celebration.md Sequence 7): a clean summary on a
// canvas, made on the phone, with the stats, the new badges and the date ONLY: no name, no gym, no
// city, no place. Flat graphite, white type, the unit in grey, ice blue the one accent, the AnyGym
// mark at the foot. The type helpers are the run card's (ui/canvasType); every number arrives
// printed by the logic.
import { canvasColors, fitSize, numberWithUnit, track, type CanvasCtx } from '../../../ui/canvasType';

export const CARD_W = 1080;
export const CARD_H = 1350;

/** A new badge on the card: its name, the tier text beside it ("10k" "lb"), and its decoded picture when the phone has it. */
export type ShareBadge = { label: string; tier?: { value: string; unit: string }; picture?: CanvasImageSource };
export type ShareSummary = {
  /** "Nov 27, 2026". */
  date: string;
  /** Printed: "58,320 lb" (absent when nothing with a weight was lifted). */
  total?: string;
  sets: string;
  /** Printed: "45 min", or absent when the Time is not known. */
  time?: string;
  badges: ShareBadge[];
};

const L = { pad: 72, dateY: 150, dateSize: 30, niceY: 300, niceSize: 128, labelSize: 30, totalLabelY: 420, totalY: 640, totalSize: 230, ruleY: 700, statLabelY: 780, statY: 880, statSize: 96, badgeLabelY: 990, badgeTop: 1020, badgeSize: 170, badgeNameY: 1240, footY: 1296, footSize: 32, track: 0.14 } as const;

function label(ctx: CanvasCtx, text2: string, family: string, text: string, x: number, y: number) {
  ctx.fillStyle = text2;
  ctx.font = `600 ${L.labelSize}px ${family}`;
  track(ctx, L.track, L.labelSize);
  ctx.fillText(text.toUpperCase(), x, y);
  track(ctx, 0, L.labelSize);
}

/** Paints `s` on `canvas` (resized to CARD_W by CARD_H). */
export function drawShareCard(canvas: HTMLCanvasElement, s: ShareSummary): void {
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d') as CanvasCtx | null;
  if (!ctx) return;
  const c = canvasColors();
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  const width = CARD_W - L.pad * 2;
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  label(ctx, c.text2, family, s.date, L.pad, L.dateY);
  ctx.fillStyle = c.text;
  ctx.font = `900 ${L.niceSize}px ${family}`;
  track(ctx, -0.045, L.niceSize);
  ctx.fillText('Nice work.', L.pad, L.niceY, width);

  if (s.total) {
    label(ctx, c.text2, family, 'Total lifted', L.pad, L.totalLabelY);
    const size = fitSize(ctx, s.total, 900, L.totalSize, width, family);
    numberWithUnit(ctx, c, family, s.total, L.pad, L.totalY, size, Math.round(size * 0.34), -0.02);
  }
  ctx.fillStyle = c.hairline;
  ctx.fillRect(L.pad, L.ruleY, width, 2);

  const half = width / 2;
  label(ctx, c.text2, family, s.sets === '1' ? 'Set' : 'Sets', L.pad, L.statLabelY);
  numberWithUnit(ctx, c, family, s.sets, L.pad, L.statY, L.statSize, L.statSize * 0.4, -0.02);
  if (s.time) {
    label(ctx, c.text2, family, 'Time', L.pad + half, L.statLabelY);
    numberWithUnit(ctx, c, family, s.time, L.pad + half, L.statY, L.statSize, L.statSize * 0.4, -0.02);
  }

  if (s.badges.length) {
    label(ctx, c.text2, family, s.badges.length === 1 ? 'New badge' : 'New badges', L.pad, L.badgeLabelY);
    const slot = width / 3;
    s.badges.slice(0, 3).forEach((b, i) => {
      const x = L.pad + slot * i;
      if (b.picture) ctx.drawImage(b.picture, x, L.badgeTop, L.badgeSize, L.badgeSize);
      else {
        // PLAN M18d: no picture (offline and never kept): the screen's flat titanium square, never an empty slot.
        const inset = Math.round(L.badgeSize * 0.125);
        ctx.fillStyle = c.titanium;
        ctx.fillRect(x + inset, L.badgeTop + inset, L.badgeSize - inset * 2, L.badgeSize - inset * 2);
      }
      ctx.fillStyle = c.text;
      ctx.font = `800 30px ${family}`;
      ctx.fillText(b.label, x, L.badgeNameY, slot - 16);
      // The tier text beside the art, as on the screen (ui/badges/TierText): the figure white, the unit titanium.
      if (b.tier) {
        ctx.font = `800 28px ${family}`;
        ctx.fillText(b.tier.value, x, L.badgeNameY + 36, slot - 16);
        const end = x + Math.min(ctx.measureText(b.tier.value).width, slot - 16) + 8;
        ctx.fillStyle = c.titanium;
        ctx.font = `700 24px ${family}`;
        ctx.fillText(b.tier.unit, end, L.badgeNameY + 36, Math.max(0, x + slot - 16 - end));
      }
    });
  }

  ctx.fillStyle = c.text2;
  ctx.font = `700 ${L.footSize}px ${family}`;
  track(ctx, L.track, L.footSize);
  ctx.textAlign = 'right';
  ctx.fillText('AnyGym', CARD_W - L.pad, L.footY);
  track(ctx, 0, L.footSize);
}

/** The card as a PNG file, or null when the phone cannot make one. */
export function shareCardFile(s: ShareSummary, name: string): Promise<File | null> {
  const canvas = document.createElement('canvas');
  drawShareCard(canvas, s);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ? new File([b], name, { type: 'image/png' }) : null), 'image/png'));
}
