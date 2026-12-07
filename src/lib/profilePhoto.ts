// PLAN YOU1: the optional photo on the You tab. Pure: where the centred square is cut from a
// picture, the size it is kept at, the cap on what is stored, and the check a stored or restored
// row must pass. The photo never leaves the phone except inside the person's own backup file.

/** The side of the kept square, in pixels (the circle is 56 pt, so 256 px is sharp at 3x and more). */
export const PHOTO_SIZE = 256;

/** The cap on the stored JPEG: about 60 KB (a 256 px photo is usually 10 to 30 KB). */
export const PHOTO_MAX_BYTES = 60_000;

/** JPEG qualities tried in order until the photo fits the cap. */
export const PHOTO_QUALITIES = [0.85, 0.75, 0.6, 0.45] as const;

/** One stored photo (db table profilePhoto, schema 13): one row, id 'me', the JPEG as base64. */
export type ProfilePhotoRow = { id: 'me'; jpeg: string; bytes: number; updatedAt: number };

/** The centred square of a `width` x `height` picture and the size it is drawn at (never scaled up). */
export function squareCrop(width: number, height: number, max = PHOTO_SIZE): { sx: number; sy: number; side: number; out: number } {
  const side = Math.min(width, height);
  return { sx: Math.floor((width - side) / 2), sy: Math.floor((height - side) / 2), side, out: Math.max(1, Math.min(max, side)) };
}

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** The number of bytes `b64` decodes to. */
export function base64Bytes(b64: string): number {
  const pad = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return (b64.length / 4) * 3 - pad;
}

/** A JPEG (it starts FF D8 FF, "/9j/" in base64) as well formed base64, within the cap. */
export function isPhotoJpeg(v: unknown): v is string {
  return typeof v === 'string' && v.length % 4 === 0 && v.startsWith('/9j/') && BASE64.test(v) && base64Bytes(v) <= PHOTO_MAX_BYTES;
}

/** A stored or restored photo row: exactly these fields, a real JPEG within the cap, its size right. */
export function isPhotoRow(v: unknown): v is ProfilePhotoRow {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const r = v as Record<string, unknown>;
  if (Object.keys(r).sort().join() !== 'bytes,id,jpeg,updatedAt') return false;
  return r.id === 'me' && isPhotoJpeg(r.jpeg) && r.bytes === base64Bytes(r.jpeg) && typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt);
}
