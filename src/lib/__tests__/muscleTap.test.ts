import { describe, expect, it } from 'vitest';
import { distanceToBox, FINGER_RADIUS, nearestRegion, type Piece } from '../muscleTap';

const box = (left: number, top: number, w: number, h: number) => ({ left, top, right: left + w, bottom: top + h });

describe('muscleTap: the nearest muscle within a finger of the tap', () => {
  it('a finger is 22 points', () => {
    expect(FINGER_RADIUS).toBe(22);
  });

  it('distance to a box: 0 inside, straight out to a side, diagonal to a corner', () => {
    const b = box(10, 10, 10, 10);
    expect(distanceToBox({ x: 15, y: 15 }, b)).toBe(0);
    expect(distanceToBox({ x: 25, y: 15 }, b)).toBe(5);
    expect(distanceToBox({ x: 23, y: 24 }, b)).toBe(5);
  });

  it('a tap inside a thin strip picks it', () => {
    const pieces: Piece[] = [{ region: 'hamstring', box: box(100, 100, 3, 40) }];
    expect(nearestRegion({ x: 101, y: 120 }, pieces)).toBe('hamstring');
  });

  it('a tap beside a 3 px strip, within a finger, picks it', () => {
    const pieces: Piece[] = [{ region: 'hamstring', box: box(100, 100, 3, 40) }];
    expect(nearestRegion({ x: 115, y: 120 }, pieces)).toBe('hamstring');
    expect(nearestRegion({ x: 103 + 22, y: 120 }, pieces)).toBe('hamstring');
  });

  it('a tap far from every region picks none', () => {
    const pieces: Piece[] = [{ region: 'hamstring', box: box(100, 100, 3, 40) }, { region: 'calves', box: box(100, 150, 6, 30) }];
    expect(nearestRegion({ x: 160, y: 120 }, pieces)).toBeNull();
    expect(nearestRegion({ x: 103 + 22.5, y: 120 }, pieces.slice(0, 1))).toBeNull();
    expect(nearestRegion({ x: 0, y: 0 }, [])).toBeNull();
  });

  it('the nearest piece wins over a farther one in reach', () => {
    const pieces: Piece[] = [{ region: 'glutes', box: box(80, 60, 30, 30) }, { region: 'hamstring', box: box(100, 100, 3, 40) }];
    expect(nearestRegion({ x: 104, y: 98 }, pieces)).toBe('hamstring');
    expect(nearestRegion({ x: 104, y: 92 }, pieces)).toBe('glutes');
  });

  it('a region counts by its closest piece (left and right legs)', () => {
    const pieces: Piece[] = [
      { region: 'hamstring', box: box(40, 100, 3, 40) },
      { region: 'hamstring', box: box(100, 100, 3, 40) },
      { region: 'calves', box: box(70, 150, 5, 30) },
    ];
    expect(nearestRegion({ x: 108, y: 130 }, pieces)).toBe('hamstring');
  });

  it('a tie (inside two boxes) goes to the region whose centre is nearest', () => {
    const pieces: Piece[] = [{ region: 'quads', box: box(0, 0, 100, 100) }, { region: 'adductors', box: box(45, 40, 20, 20) }];
    // Inside both: adductors' centre (55, 50) is nearer to (60, 50) than quads' (50, 50).
    expect(nearestRegion({ x: 60, y: 50 }, pieces)).toBe('adductors');
    // Inside both, nearer the quads' centre.
    expect(nearestRegion({ x: 50, y: 48 }, pieces)).toBe('quads');
    // Inside only the big box: no tie, the big one.
    expect(nearestRegion({ x: 10, y: 10 }, pieces)).toBe('quads');
  });

  it('an equal distance outside two boxes goes to the nearer centre', () => {
    const pieces: Piece[] = [{ region: 'a', box: box(0, 0, 10, 40) }, { region: 'b', box: box(20, 0, 10, 10) }];
    // 5 from both edges; b's centre (25, 5) is nearer to (15, 5) than a's (5, 20).
    expect(nearestRegion({ x: 15, y: 5 }, pieces)).toBe('b');
  });

  it('the radius can be set', () => {
    const pieces: Piece[] = [{ region: 'hamstring', box: box(100, 100, 3, 40) }];
    expect(nearestRegion({ x: 113, y: 120 }, pieces, 5)).toBeNull();
  });
});
