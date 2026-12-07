// PLAN YOU1: a picked picture becomes the You tab's photo: decoded on the phone (its orientation
// applied), cut to the centred square, drawn at most 256 px and re-encoded as a JPEG under the cap.
// Re-encoding also drops the original file's metadata (place, camera). Nothing is sent anywhere.
import { PHOTO_MAX_BYTES, PHOTO_QUALITIES, squareCrop } from './profilePhoto';
import { blobToBase64, decodeImage, toJpeg } from './reporting/screenshots';

/** Why a picture could not become the photo, in words the You tab shows. */
export class PhotoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PhotoError';
  }
}
export const NOT_A_PICTURE = 'That file is not a picture this phone can open.';
export const TOO_LARGE = 'That picture is too detailed to keep small. Try another one.';

type Decoded = { source: CanvasImageSource; width: number; height: number; close: () => void };
type CanvasLike = Pick<HTMLCanvasElement, 'width' | 'height' | 'getContext'>;

/** The browser pieces, replaceable in tests. */
export type EncodeEnv = {
  decode: (file: Blob) => Promise<Decoded>;
  canvas: () => CanvasLike;
  encode: (canvas: CanvasLike, quality: number) => Promise<Blob | null>;
  base64: (blob: Blob) => Promise<string>;
};

const browserEnv: EncodeEnv = {
  decode: decodeImage,
  canvas: () => document.createElement('canvas'),
  encode: (canvas, quality) => toJpeg(canvas as HTMLCanvasElement, quality),
  base64: blobToBase64,
};

/** The photo as base64 JPEG and its size. Throws a PhotoError with plain words when it cannot be made. */
export async function preparePhoto(file: Blob, env: EncodeEnv = browserEnv): Promise<{ jpeg: string; bytes: number }> {
  if (file.type && !file.type.startsWith('image/')) throw new PhotoError(NOT_A_PICTURE);
  const img = await env.decode(file).catch(() => {
    throw new PhotoError(NOT_A_PICTURE);
  });
  try {
    if (!img.width || !img.height) throw new PhotoError(NOT_A_PICTURE);
    const crop = squareCrop(img.width, img.height);
    const canvas = env.canvas();
    canvas.width = crop.out;
    canvas.height = crop.out;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
    if (!ctx) throw new PhotoError(NOT_A_PICTURE);
    ctx.drawImage(img.source, crop.sx, crop.sy, crop.side, crop.side, 0, 0, crop.out, crop.out);
    for (const quality of PHOTO_QUALITIES) {
      const blob = await env.encode(canvas, quality);
      if (blob && blob.size <= PHOTO_MAX_BYTES) return { jpeg: await env.base64(blob), bytes: blob.size };
    }
    throw new PhotoError(TOO_LARGE);
  } finally {
    img.close();
  }
}
