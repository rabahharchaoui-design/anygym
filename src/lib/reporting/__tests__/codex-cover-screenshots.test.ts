import { afterEach, describe, expect, it, vi } from 'vitest';
import { blobToBase64, MAX_BYTES, prepareScreenshot } from '../screenshots';

afterEach(() => vi.unstubAllGlobals());

function canvasEnvironment(sizes: Array<number | null>, width = 1200, height = 600) {
  const close = vi.fn();
  const drawImage = vi.fn();
  const toBlob = vi.fn((cb: (blob: Blob | null) => void, _type: string, _quality: number) => {
    const size = sizes.shift();
    cb(size == null ? null : new Blob([new Uint8Array(size)], { type: 'image/jpeg' }));
  });
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage }), toBlob };
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width, height, close })));
  vi.stubGlobal('document', { createElement: () => canvas });
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:preview') });
  return { close, drawImage, toBlob, canvas };
}

describe('screenshot preparation', () => {
  it('tries lower quality until the JPEG fits, and closes the decoded image', async () => {
    const env = canvasEnvironment([MAX_BYTES + 1, 3]);
    const result = await prepareScreenshot(new Blob(['source']));
    expect(result).toEqual({ base64: 'AAAA', previewUrl: 'blob:preview', bytes: 3 });
    expect(env.toBlob.mock.calls.map((call) => call.slice(1))).toEqual([['image/jpeg', 0.7], ['image/jpeg', 0.6]]);
    expect(env.drawImage).toHaveBeenCalledTimes(2);
    expect([env.canvas.width, env.canvas.height]).toEqual([900, 450]);
    expect(env.close).toHaveBeenCalledOnce();
  });

  it('rejects oversized or unencodable results after all attempts and closes the image', async () => {
    const env = canvasEnvironment(Array(12).fill(MAX_BYTES + 1));
    await expect(prepareScreenshot(new Blob())).rejects.toThrow('too large');
    expect(env.toBlob).toHaveBeenCalledTimes(12);
    expect([env.canvas.width, env.canvas.height]).toEqual([506, 254]);
    expect(env.close).toHaveBeenCalledOnce();
  });

  it('rejects an empty image and a missing canvas context, closing each bitmap', async () => {
    const empty = canvasEnvironment([], 0, 1);
    await expect(prepareScreenshot(new Blob())).rejects.toThrow('empty image');
    expect(empty.close).toHaveBeenCalledOnce();
    const noCanvas = canvasEnvironment([]);
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    await expect(prepareScreenshot(new Blob())).rejects.toThrow('no canvas');
    expect(noCanvas.close).toHaveBeenCalledOnce();
  });

  it('encodes binary blobs across the chunk boundary', async () => {
    const bytes = new Uint8Array(0x8001).fill(255);
    expect(await blobToBase64(new Blob([bytes]))).toBe(Buffer.from(bytes).toString('base64'));
  });
});
