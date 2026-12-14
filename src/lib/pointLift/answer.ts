// Reads a recognition answer strictly (docs/point-and-lift.md, Recognition). The worker runs it on the
// model's reply and the app runs it again on the worker's: nothing unchecked is ever trusted or shown.
// No imports beyond types, so the worker can share this file.
import type { Box, Guess } from './types';

export const MAX_GUESSES = 3;

export type Answer = { guesses: Guess[]; box?: Box };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const fraction = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
// A box edge may land a hair past 1 from rounding; anything more is not a box.
const SLACK = 1e-6;

function boxOf(v: unknown): Box | undefined {
  if (!isObj(v)) return undefined;
  const { x, y, w, h } = v;
  if (!fraction(x) || !fraction(y) || !fraction(w) || !fraction(h)) return undefined;
  if (w <= 0 || h <= 0 || x + w > 1 + SLACK || y + h > 1 + SLACK) return undefined;
  return { x, y, w, h };
}

/**
 * The answer as the app may use it: guesses with known ids only (unknown ids dropped, each id once,
 * confidences clamped to 0..1, best first), and a box only when it is a valid one. More than 3
 * guesses, or anything that is not this shape, counts as no guess at all.
 */
export function parseAnswer(raw: unknown, ids: ReadonlySet<string>): Answer {
  if (!isObj(raw) || !Array.isArray(raw.guesses) || raw.guesses.length > MAX_GUESSES) return { guesses: [] };
  const best = new Map<string, number>();
  for (const g of raw.guesses) {
    if (!isObj(g) || typeof g.id !== 'string' || !ids.has(g.id)) continue;
    if (typeof g.confidence !== 'number' || !Number.isFinite(g.confidence)) continue;
    const c = Math.min(1, Math.max(0, g.confidence));
    if (c > (best.get(g.id) ?? -1)) best.set(g.id, c);
  }
  const guesses = [...best].map(([id, confidence]) => ({ id, confidence })).sort((a, b) => b.confidence - a.confidence);
  const box = guesses.length > 0 ? boxOf(raw.box) : undefined;
  return box ? { guesses, box } : { guesses };
}
