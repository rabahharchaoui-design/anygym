// Type on a share card canvas (PLAN 4.6 run card, PLAN M18b workout card): the app's colours read
// from the tokens, letter spacing, fitting a line to a width and a number with its smaller unit.
// Layout only: these measure and paint printed text, they never work out a value.
import { splitPrinted } from '../lib/printedUnit';

export type CanvasColors = { bg: string; text: string; text2: string; accent: string; hairline: string; titanium: string };

/** The token colours, as the screen shows them. */
export function canvasColors(): CanvasColors {
  const css = getComputedStyle(document.documentElement);
  const read = (token: string) => css.getPropertyValue(token).trim();
  return { bg: read('--bg'), text: read('--text'), text2: read('--text-2'), accent: read('--accent'), hairline: read('--hairline'), titanium: read('--titanium') };
}

export type CanvasCtx = CanvasRenderingContext2D & { letterSpacing?: string };

/** Letter spacing where the browser has it (Safari 18 and newer); plain spacing elsewhere. */
export const track = (ctx: CanvasCtx, em: number, px: number) => {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(em * px).toFixed(1)}px`;
};

/** The largest size up to `max` at which `text` fits `width` (layout only: it measures, it never changes the text). */
export function fitSize(ctx: CanvasCtx, text: string, weight: number, max: number, width: number, family: string): number {
  ctx.font = `${weight} ${max}px ${family}`;
  const w = ctx.measureText(text).width;
  return w <= width ? max : Math.floor((max * width) / w);
}

/** Draws `value unit` from `x` on `y`, the unit smaller and grey; returns the x where it ends. */
export function numberWithUnit(ctx: CanvasCtx, c: CanvasColors, family: string, printed: string, x: number, y: number, size: number, unitSize: number, tracking: number): number {
  const [value, unit] = splitPrinted(printed);
  ctx.fillStyle = c.text;
  ctx.font = `900 ${size}px ${family}`;
  track(ctx, tracking, size);
  ctx.fillText(value, x, y);
  let end = x + ctx.measureText(value).width;
  if (unit) {
    ctx.fillStyle = c.text2;
    ctx.font = `700 ${unitSize}px ${family}`;
    track(ctx, 0, unitSize);
    const gap = unitSize * 0.25;
    ctx.fillText(unit, end + gap, y);
    end += gap + ctx.measureText(unit).width;
  }
  return end;
}
