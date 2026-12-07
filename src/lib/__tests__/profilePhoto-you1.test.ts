// PLAN YOU1: the photo's centred square, the size cap, the stored row's check, and the encoder with a
// fake canvas (the real canvas runs in tests/you-name-photo-you1.spec.ts).
import { describe, expect, it, vi } from 'vitest';
import { PHOTO_MAX_BYTES, PHOTO_SIZE, base64Bytes, isPhotoJpeg, isPhotoRow, squareCrop } from '../profilePhoto';
import { NOT_A_PICTURE, PhotoError, TOO_LARGE, preparePhoto, type EncodeEnv } from '../profilePhotoEncode';

/** A base64 JPEG of `n` bytes (FF D8 FF then filler). */
const jpegOf = (n: number) => Buffer.from([0xff, 0xd8, 0xff, ...Array<number>(n - 3).fill(7)]).toString('base64');

describe('squareCrop', () => {
  it('a wide picture: the middle square, scaled down to 256', () => {
    expect(squareCrop(4032, 3024)).toEqual({ sx: 504, sy: 0, side: 3024, out: PHOTO_SIZE });
  });
  it('a tall picture: the middle square', () => {
    expect(squareCrop(1000, 3000)).toEqual({ sx: 0, sy: 1000, side: 1000, out: 256 });
  });
  it('a small picture is never scaled up', () => {
    expect(squareCrop(100, 80)).toEqual({ sx: 10, sy: 0, side: 80, out: 80 });
    expect(squareCrop(1, 1).out).toBe(1);
  });
});

describe('the stored photo: about 60 KB at most, a real JPEG', () => {
  it('the cap is stated: 60,000 bytes', () => {
    expect(PHOTO_MAX_BYTES).toBe(60_000);
  });
  it('base64Bytes counts the decoded bytes', () => {
    for (const n of [3, 4, 5, 100, 60_000]) expect(base64Bytes(jpegOf(n))).toBe(n);
  });
  it('accepts a JPEG within the cap, refuses one over it, a PNG, junk and non strings', () => {
    expect(isPhotoJpeg(jpegOf(20_000))).toBe(true);
    expect(isPhotoJpeg(jpegOf(PHOTO_MAX_BYTES))).toBe(true);
    expect(isPhotoJpeg(jpegOf(PHOTO_MAX_BYTES + 1))).toBe(false);
    expect(isPhotoJpeg(Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]).toString('base64'))).toBe(false);
    expect(isPhotoJpeg('/9j/not base64!')).toBe(false);
    expect(isPhotoJpeg('/9j/A')).toBe(false);
    expect(isPhotoJpeg('')).toBe(false);
    expect(isPhotoJpeg(42)).toBe(false);
    expect(isPhotoJpeg({})).toBe(false);
  });
  it('a row: exactly id me, the JPEG, its true size and the time', () => {
    const jpeg = jpegOf(900);
    const row = { id: 'me', jpeg, bytes: 900, updatedAt: 5 };
    expect(isPhotoRow(row)).toBe(true);
    expect(isPhotoRow({ ...row, id: 'you' })).toBe(false);
    expect(isPhotoRow({ ...row, bytes: 899 })).toBe(false);
    expect(isPhotoRow({ ...row, updatedAt: Number.NaN })).toBe(false);
    expect(isPhotoRow({ ...row, name: 'Mira' })).toBe(false);
    const { updatedAt: _u, ...missing } = row;
    expect(isPhotoRow(missing)).toBe(false);
    expect(isPhotoRow(null)).toBe(false);
    expect(isPhotoRow([row])).toBe(false);
  });
});

function fakeEnv(width: number, height: number, sizes: number[]): EncodeEnv & { drawn: unknown[][]; qualities: number[]; closed: () => boolean } {
  const drawn: unknown[][] = [];
  const qualities: number[] = [];
  let closed = false;
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: (...a: unknown[]) => drawn.push(a) }) } as unknown as HTMLCanvasElement;
  return {
    drawn,
    qualities,
    closed: () => closed,
    decode: async () => ({ source: 'img' as unknown as CanvasImageSource, width, height, close: () => (closed = true) }),
    canvas: () => canvas,
    encode: async (_c, q) => {
      qualities.push(q);
      const size = sizes[qualities.length - 1] ?? 999_999;
      return new Blob([new Uint8Array(size)], { type: 'image/jpeg' });
    },
    base64: async (b) => `b64:${b.size}`,
  };
}

describe('preparePhoto', () => {
  const file = new Blob([new Uint8Array(10)], { type: 'image/jpeg' });
  it('draws the centred square at 256 and keeps the first quality under the cap', async () => {
    const env = fakeEnv(4032, 3024, [90_000, 41_000]);
    expect(await preparePhoto(file, env)).toEqual({ jpeg: 'b64:41000', bytes: 41_000 });
    expect(env.drawn).toEqual([['img', 504, 0, 3024, 3024, 0, 0, 256, 256]]);
    expect(env.qualities).toEqual([0.85, 0.75]);
    expect(env.closed()).toBe(true);
  });
  it('refuses honestly when no quality fits the cap', async () => {
    const env = fakeEnv(300, 300, [70_000, 70_000, 70_000, 70_000]);
    await expect(preparePhoto(file, env)).rejects.toEqual(new PhotoError(TOO_LARGE));
    expect(env.closed()).toBe(true);
  });
  it('refuses a file that is not a picture, or one the phone cannot open', async () => {
    const env = fakeEnv(300, 300, [1000]);
    await expect(preparePhoto(new Blob(['x'], { type: 'application/pdf' }), env)).rejects.toThrow(NOT_A_PICTURE);
    const broken = { ...env, decode: vi.fn(async () => Promise.reject(new Error('bad'))) };
    await expect(preparePhoto(file, broken)).rejects.toThrow(NOT_A_PICTURE);
    await expect(preparePhoto(file, fakeEnv(0, 0, [1000]))).rejects.toThrow(NOT_A_PICTURE);
  });
});
