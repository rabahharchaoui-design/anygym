// PL-a: recognize() against a fake worker. No network: every fetch here is a stub. Each status,
// malformed JSON, unknown ids, more than 3 guesses, out of range numbers, a slow answer past 5 s and
// offline; the frame is never stored and nothing but our worker is called.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRecognize, RECOGNIZE_PATH, TIMEOUT_MS, toBase64, type RecognizeDeps } from '../recognize';

const BASE = 'https://worker.test';
const SCAN_ID = 'scan-id-for-tests-0001';
const JPEG = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9])], { type: 'image/jpeg' });

type Call = { url: string; init: RequestInit };
let calls: Call[];
let online: boolean;

const reply = (status: number, body: unknown, raw = false) => async (url: string, init: RequestInit) => {
  calls.push({ url, init });
  return new Response(raw ? String(body) : JSON.stringify(body), { status });
};

function deps(fetchImpl: (url: string, init: RequestInit) => Promise<Response>): RecognizeDeps {
  return {
    base: BASE,
    fetch: fetchImpl as unknown as typeof fetch,
    scanId: () => SCAN_ID,
    online: () => online,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
  };
}

beforeEach(() => {
  calls = [];
  online = true;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('recognize: the request', () => {
  it('posts only to our worker, the frame as base64 JPEG plus the anonymous scan id, no cookies', async () => {
    const r = await makeRecognize(deps(reply(200, { guesses: [{ id: 'leg_press', confidence: 0.9 }] })))(JPEG);
    expect(r).toEqual({ status: 'ok', guesses: [{ id: 'leg_press', confidence: 0.9 }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`${BASE}${RECOGNIZE_PATH}`);
    expect(calls[0]!.init.method).toBe('POST');
    expect(calls[0]!.init.credentials).toBe('omit');
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(Object.keys(body).sort()).toEqual(['image', 'scanId']);
    expect(body.scanId).toBe(SCAN_ID);
    expect(body.image).toBe(await toBase64(JPEG));
    expect(atob(body.image).charCodeAt(0)).toBe(0xff);
  });

  it('toBase64 handles a frame larger than one chunk', async () => {
    const big = new Uint8Array(100_000).map((_, i) => i % 256);
    const b64 = await toBase64(new Blob([big]));
    expect(atob(b64).length).toBe(100_000);
    expect(atob(b64).charCodeAt(99_999)).toBe(99_999 % 256);
  });

  it('stores nothing: no storage is touched while recognizing', async () => {
    const touched: string[] = [];
    const spy = new Proxy({}, { get: (_t, k) => (touched.push(String(k)), () => null) });
    vi.stubGlobal('localStorage', spy);
    vi.stubGlobal('indexedDB', spy);
    try {
      await makeRecognize(deps(reply(200, { guesses: [] })))(JPEG);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(touched).toEqual([]);
  });
});

describe('recognize: answers', () => {
  it('keeps the box when it is valid', async () => {
    const r = await makeRecognize(deps(reply(200, { guesses: [{ id: 'pec_deck', confidence: 0.7 }], box: { x: 0.1, y: 0.1, w: 0.8, h: 0.7 } })))(JPEG);
    expect(r).toEqual({ status: 'ok', guesses: [{ id: 'pec_deck', confidence: 0.7 }], box: { x: 0.1, y: 0.1, w: 0.8, h: 0.7 } });
  });

  it('drops unknown ids and clamps out of range numbers; a bad box is dropped', async () => {
    const r = await makeRecognize(deps(reply(200, { guesses: [{ id: 'not_a_machine', confidence: 0.99 }, { id: 'rower', confidence: 3 }, { id: 'treadmill', confidence: -1 }], box: { x: 2, y: 0, w: 1, h: 1 } })))(JPEG);
    expect(r).toEqual({ status: 'ok', guesses: [{ id: 'rower', confidence: 1 }, { id: 'treadmill', confidence: 0 }] });
  });

  it('more than 3 guesses counts as no guess', async () => {
    const four = ['leg_press', 'pec_deck', 'rower', 'treadmill'].map((id) => ({ id, confidence: 0.5 }));
    expect(await makeRecognize(deps(reply(200, { guesses: four })))(JPEG)).toEqual({ status: 'ok', guesses: [] });
  });

  it('malformed JSON or a wrong shape is never trusted', async () => {
    expect(await makeRecognize(deps(reply(200, '{"guesses": [', true)))(JPEG)).toEqual({ status: 'error' });
    expect(await makeRecognize(deps(reply(200, '<html>', true)))(JPEG)).toEqual({ status: 'error' });
    expect(await makeRecognize(deps(reply(200, { result: 'leg_press' })))(JPEG)).toEqual({ status: 'ok', guesses: [] });
  });

  it('maps each worker status: 429 limited, 504 timeout, 503 not configured and the rest error', async () => {
    expect(await makeRecognize(deps(reply(429, { error: 'rate' })))(JPEG)).toEqual({ status: 'limited' });
    expect(await makeRecognize(deps(reply(504, { error: 'timeout' })))(JPEG)).toEqual({ status: 'timeout' });
    expect(await makeRecognize(deps(reply(503, { error: 'not configured' })))(JPEG)).toEqual({ status: 'error' });
    for (const s of [400, 403, 413, 500, 502]) expect(await makeRecognize(deps(reply(s, { guesses: [{ id: 'rower', confidence: 1 }] })))(JPEG)).toEqual({ status: 'error' });
  });
});

describe('recognize: offline and slow', () => {
  it('offline: answers at once without calling anything', async () => {
    online = false;
    expect(await makeRecognize(deps(reply(200, { guesses: [] })))(JPEG)).toEqual({ status: 'offline' });
    expect(calls).toHaveLength(0);
  });

  it('a network failure while offline is offline; while online it is an error', async () => {
    const fail = async () => {
      online = false;
      throw new TypeError('Load failed');
    };
    expect(await makeRecognize(deps(fail))(JPEG)).toEqual({ status: 'offline' });
    online = true;
    const failOnline = async () => {
      throw new TypeError('Load failed');
    };
    expect(await makeRecognize(deps(failOnline))(JPEG)).toEqual({ status: 'error' });
  });

  it('a worker slower than 5 s is cut off: timeout, and the request is aborted', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    const slow = (_url: string, init: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        signal = init.signal ?? undefined;
        const t = setTimeout(() => resolve(new Response(JSON.stringify({ guesses: [{ id: 'rower', confidence: 1 }] }))), 8000);
        signal?.addEventListener('abort', () => {
          clearTimeout(t);
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    const pending = makeRecognize(deps(slow))(JPEG);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual({ status: 'timeout' });
    expect(signal?.aborted).toBe(true);
  });

  it('an answer just inside 5 s is used', async () => {
    vi.useFakeTimers();
    const quick = () => new Promise<Response>((resolve) => setTimeout(() => resolve(new Response(JSON.stringify({ guesses: [{ id: 'rower', confidence: 0.9 }] }))), TIMEOUT_MS - 50));
    const pending = makeRecognize(deps(quick))(JPEG);
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect(await pending).toEqual({ status: 'ok', guesses: [{ id: 'rower', confidence: 0.9 }] });
  });
});
