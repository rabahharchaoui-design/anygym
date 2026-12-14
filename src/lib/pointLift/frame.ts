// Frame preparation before upload, the pure parts (docs/point-and-lift.md, Before upload): crop to the
// lock on frame, downscale to 512 px on the long side, JPEG at about 0.7 (re-encoding drops all
// metadata). The camera capture itself is PL-b; the frame stays in memory and is never stored.

export const LONG_SIDE = 512;
export const JPEG_QUALITY = 0.7;

export type Size = { w: number; h: number };
export type Rect = { x: number; y: number; w: number; h: number };

/** The upload size: the long side at most 512 px, aspect kept, never scaled up, at least 1 px. */
export function fitLongSide(src: Size, long = LONG_SIDE): Size {
  const scale = Math.min(1, long / Math.max(src.w, src.h));
  return { w: Math.max(1, Math.round(src.w * scale)), h: Math.max(1, Math.round(src.h * scale)) };
}

/**
 * The part of the camera picture inside the lock on frame. The video fills `view` like CSS
 * object-fit: cover (centred, cropped on one axis); `frame` is in view coordinates. Answer in video
 * pixels, kept inside the picture.
 */
export function cropRect(video: Size, view: Size, frame: Rect): Rect {
  const scale = Math.max(view.w / video.w, view.h / video.h);
  const offX = (video.w * scale - view.w) / 2;
  const offY = (video.h * scale - view.h) / 2;
  const x0 = clamp((frame.x + offX) / scale, 0, video.w);
  const y0 = clamp((frame.y + offY) / scale, 0, video.h);
  const x1 = clamp((frame.x + frame.w + offX) / scale, 0, video.w);
  const y1 = clamp((frame.y + frame.h + offY) / scale, 0, video.h);
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
