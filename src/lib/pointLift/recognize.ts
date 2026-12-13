// recognize(frame): the one Point & Lift recognition call (docs/point-and-lift.md, Recognition). Posts
// the prepared frame to our own worker (POST /v1/recognize), which holds the vision key; nothing else
// is contacted. 5 s from the call to the answer. The frame is sent from memory and never stored; the
// answer is checked as strictly as the worker checks the model's.
import { API_BASE } from '../reporting/config';
import { parseAnswer } from './answer';
import { MACHINE_IDS } from './machines';
import { scanIdFrom } from './scanId';
import type { Frame, Recognition } from './types';

export const TIMEOUT_MS = 5000;
export const RECOGNIZE_PATH = '/v1/recognize';

export type RecognizeDeps = {
  base: string;
  fetch: typeof fetch;
  scanId: () => string;
  online: () => boolean;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (t: unknown) => void;
};

/** Base64 of the JPEG bytes, in chunks (a long String.fromCharCode spread overflows the stack). */
export async function toBase64(frame: Frame): Promise<string> {
  const bytes = new Uint8Array(await frame.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** What a worker status means for the app. */
function statusOf(status: number): 'limited' | 'timeout' | 'error' {
  if (status === 429) return 'limited';
  if (status === 504) return 'timeout';
  // 503 "not configured" (no key on the worker yet), 4xx, 5xx: an honest error, never a fake result.
  return 'error';
}

export function makeRecognize(deps: RecognizeDeps): (frame: Frame) => Promise<Recognition> {
  return async (frame) => {
    if (!deps.online()) return { status: 'offline' };
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = deps.setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, TIMEOUT_MS);
    try {
      const image = await toBase64(frame);
      const res = await deps.fetch(`${deps.base}${RECOGNIZE_PATH}`, {
        method: 'POST',
        // text/plain keeps it a simple request (no preflight), like the reports (reporting/transport.ts).
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ image, scanId: deps.scanId() }),
        signal: ctrl.signal,
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!res.ok) return { status: statusOf(res.status) };
      let body: unknown;
      try {
        body = JSON.parse(await res.text());
      } catch {
        return timedOut ? { status: 'timeout' } : { status: 'error' };
      }
      const answer = parseAnswer(body, MACHINE_IDS);
      return { status: 'ok', ...answer };
    } catch {
      if (timedOut) return { status: 'timeout' };
      return deps.online() ? { status: 'error' } : { status: 'offline' };
    } finally {
      deps.clearTimeout(timer);
    }
  };
}

const storage = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

/** The app's recognize(), bound to our worker. */
export const recognize: (frame: Frame) => Promise<Recognition> = (frame) =>
  makeRecognize({
    base: API_BASE,
    fetch: (...a) => globalThis.fetch(...a),
    scanId: () => scanIdFrom(storage()),
    online: () => globalThis.navigator?.onLine !== false,
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (t) => globalThis.clearTimeout(t as ReturnType<typeof setTimeout>),
  })(frame);
