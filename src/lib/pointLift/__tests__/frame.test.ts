// PL-a: the pure parts of frame preparation (crop and downscale sizes).
import { describe, expect, it } from 'vitest';
import { cropRect, fitLongSide, JPEG_QUALITY, LONG_SIDE } from '../frame';

describe('fitLongSide', () => {
  it('downscales to 512 px on the long side, keeping the aspect', () => {
    expect(LONG_SIDE).toBe(512);
    expect(JPEG_QUALITY).toBe(0.7);
    expect(fitLongSide({ w: 1080, h: 1920 })).toEqual({ w: 288, h: 512 });
    expect(fitLongSide({ w: 4032, h: 3024 })).toEqual({ w: 512, h: 384 });
    expect(fitLongSide({ w: 1000, h: 1000 })).toEqual({ w: 512, h: 512 });
  });

  it('never scales up, never goes below 1 px', () => {
    expect(fitLongSide({ w: 300, h: 400 })).toEqual({ w: 300, h: 400 });
    expect(fitLongSide({ w: 10000, h: 1 })).toEqual({ w: 512, h: 1 });
  });
});

describe('cropRect', () => {
  it('maps the lock on frame into the video when the video is wider than the view (cropped left and right)', () => {
    // 1920x1080 video in a 393x852 view: scale 852/1080, 1514.7 pt shown wide, 560.8 pt cut each side.
    const r = cropRect({ w: 1920, h: 1080 }, { w: 393, h: 852 }, { x: 40, y: 150, w: 313, h: 400 });
    expect(r).toEqual({ x: 762, y: 190, w: 397, h: 507 });
    expect(r.x).toBeGreaterThan(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1920);
  });

  it('maps a full view frame onto exactly the visible part of a taller video', () => {
    expect(cropRect({ w: 1080, h: 1920 }, { w: 1080, h: 1080 }, { x: 0, y: 0, w: 1080, h: 1080 })).toEqual({ x: 0, y: 420, w: 1080, h: 1080 });
  });

  it('keeps the crop inside the picture when the frame runs past the view', () => {
    expect(cropRect({ w: 100, h: 100 }, { w: 100, h: 100 }, { x: -20, y: 50, w: 200, h: 100 })).toEqual({ x: 0, y: 50, w: 100, h: 50 });
  });
});
