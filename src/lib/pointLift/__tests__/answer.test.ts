// PL-a: the strict answer check shared by the worker and the app.
import { describe, expect, it } from 'vitest';
import { parseAnswer } from '../answer';

const IDS = new Set(['leg_press', 'pec_deck', 'rower', 'lat_pulldown']);

describe('parseAnswer', () => {
  it('keeps known ids, best first, with a valid box', () => {
    const a = parseAnswer({ guesses: [{ id: 'pec_deck', confidence: 0.3 }, { id: 'leg_press', confidence: 0.9 }], box: { x: 0.1, y: 0.2, w: 0.5, h: 0.6 } }, IDS);
    expect(a).toEqual({ guesses: [{ id: 'leg_press', confidence: 0.9 }, { id: 'pec_deck', confidence: 0.3 }], box: { x: 0.1, y: 0.2, w: 0.5, h: 0.6 } });
  });

  it('drops unknown ids and bad confidences; clamps numbers to 0..1; each id once', () => {
    const a = parseAnswer(
      {
        guesses: [
          { id: 'spaceship', confidence: 0.99 },
          { id: 'rower', confidence: 1.7 },
          { id: 'leg_press', confidence: -0.2 },
        ],
      },
      IDS,
    );
    expect(a.guesses).toEqual([{ id: 'rower', confidence: 1 }, { id: 'leg_press', confidence: 0 }]);
    expect(parseAnswer({ guesses: [{ id: 'rower', confidence: '0.9' }, { id: 'rower', confidence: Number.NaN }, { confidence: 0.5 }] }, IDS).guesses).toEqual([]);
    expect(parseAnswer({ guesses: [{ id: 'rower', confidence: 0.4 }, { id: 'rower', confidence: 0.6 }] }, IDS).guesses).toEqual([{ id: 'rower', confidence: 0.6 }]);
  });

  it('more than 3 guesses, or not this shape at all, is no guess', () => {
    const four = ['leg_press', 'pec_deck', 'rower', 'lat_pulldown'].map((id) => ({ id, confidence: 0.5 }));
    expect(parseAnswer({ guesses: four }, IDS)).toEqual({ guesses: [] });
    for (const bad of [null, 'leg_press', 42, [], { guesses: 'leg_press' }, { guess: [] }]) expect(parseAnswer(bad, IDS)).toEqual({ guesses: [] });
  });

  it('a box outside 0..1, empty, past the edge or not numbers is dropped (the brackets lock onto the viewfinder)', () => {
    const guesses = [{ id: 'rower', confidence: 0.9 }];
    for (const box of [{ x: -0.1, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0, w: 0, h: 0.5 }, { x: 0.6, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.7, w: 0.5, h: 0.4 }, { x: '0', y: 0, w: 1, h: 1 }, [0, 0, 1, 1], null]) {
      expect(parseAnswer({ guesses, box }, IDS), JSON.stringify(box)).toEqual({ guesses });
    }
    expect(parseAnswer({ guesses, box: { x: 0, y: 0, w: 1, h: 1 } }, IDS).box).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it('no box without a guess', () => {
    expect(parseAnswer({ guesses: [], box: { x: 0, y: 0, w: 1, h: 1 } }, IDS)).toEqual({ guesses: [] });
  });
});
