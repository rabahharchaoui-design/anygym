// PLAN M19a bug 2: which question Finish asks first.
import { describe, expect, it } from 'vitest';
import { finishAsk, leftTitle } from '../finishAsk';

const e = (exerciseId: string, sets: number, extra: { warmup?: boolean; finisher?: true; noFit?: true; name?: string } = {}) => ({ exerciseId, sets, warmup: extra.warmup ?? false, name: extra.name ?? exerciseId, ...(extra.finisher ? { finisher: true as const } : {}), ...(extra.noFit ? { noFit: true as const } : {}) });

describe('finishAsk (PLAN M19a)', () => {
  it('nothing logged asks to discard, whatever is planned', () => {
    expect(finishAsk([e('squat', 3)], {}, 0)).toEqual({ kind: 'empty' });
    expect(finishAsk([], {}, 0)).toEqual({ kind: 'empty' });
  });

  it('working exercises with sets left ask Finish anyway, counted once each', () => {
    expect(finishAsk([e('squat', 3), e('press', 3), e('curl', 2)], { squat: 1 }, 1)).toEqual({ kind: 'left', exercises: 3 });
    expect(finishAsk([e('squat', 3), e('press', 3)], { squat: 3 }, 3)).toEqual({ kind: 'left', exercises: 1 });
  });

  it('every working set done: no question', () => {
    expect(finishAsk([e('squat', 3), e('press', 3)], { squat: 3, press: 4 }, 7)).toBeNull();
  });

  it('warm ups, stretches, the finisher and a move the gym cannot do are never asked about', () => {
    const day = [e('warm', 2, { warmup: true }), e('squat', 3), e('hip', 1, { name: 'Hip flexor stretch' }), e('bike', 1, { finisher: true }), e('sled', 3, { noFit: true })];
    expect(finishAsk(day, { squat: 3 }, 3)).toBeNull();
  });

  it('a logged warm up alone is something logged (never a discard)', () => {
    expect(finishAsk([e('warm', 2, { warmup: true }), e('squat', 3)], { warm: 1 }, 1)).toEqual({ kind: 'left', exercises: 1 });
  });

  it('a row put back beyond the planned sets counts as left, once per exercise, never on a warm up', () => {
    const day = [e('warm', 1, { warmup: true }), e('squat', 3), e('press', 3)];
    const done = { squat: 3, press: 3 };
    expect(finishAsk(day, done, 6, new Set(['squat']))).toEqual({ kind: 'left', exercises: 1 });
    expect(finishAsk(day, { ...done, squat: 2 }, 5, new Set(['squat']))).toEqual({ kind: 'left', exercises: 1 });
    expect(finishAsk(day, done, 6, new Set(['warm']))).toBeNull();
  });

  it('plain words', () => {
    expect(leftTitle(1)).toBe('1 exercise left');
    expect(leftTitle(3)).toBe('3 exercises left');
  });
});
