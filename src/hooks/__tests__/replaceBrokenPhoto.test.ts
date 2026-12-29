// A kept photo that does not draw is replaced by a fresh copy, and never deleted before there is one.
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { replaceBrokenPhoto } from '../replaceBrokenPhoto';

const typed = (body: string, type: string) => new Response(body, { headers: { 'Content-Type': type } });
let kept: Map<string, Response>;
let win: EventTarget;
let online: boolean;
let answers: Array<() => Response | Promise<Response>>;
let asked: string[];

beforeEach(() => {
  kept = new Map();
  win = new EventTarget();
  online = true;
  answers = [];
  asked = [];
  const cache = { match: async (u: string) => kept.get(u), put: async (u: string, r: Response) => void kept.set(u, r) };
  vi.stubGlobal('caches', { match: async (u: string, o: { cacheName: string }) => (o.cacheName === 'exercise-photos' ? kept.get(u) : undefined), open: async () => cache });
  vi.stubGlobal('navigator', { get onLine() { return online; } });
  vi.stubGlobal('fetch', async (u: string) => (asked.push(u), answers.shift()!()));
});
afterEach(() => vi.unstubAllGlobals());

const settled = () => new Promise((r) => setTimeout(r, 0));
const body = (u: string) => kept.get(u)!.clone().text();

it('offline it waits; with signal the fresh photo goes over the bad one, once a visit', async () => {
  const url = '/ex/A/0.webp?v=1';
  kept.set(url, typed('bad', 'image/webp'));
  answers = [() => typed('good', 'image/webp')];
  online = false;
  replaceBrokenPhoto(url, win as unknown as Window);
  await settled();
  expect(asked).toEqual([]);
  online = true;
  win.dispatchEvent(new Event('online'));
  await settled();
  expect(asked).toEqual(['/ex/A/0.webp?v=1&save']);
  expect(await body(url)).toBe('good');
  replaceBrokenPhoto(url, win as unknown as Window);
  win.dispatchEvent(new Event('online'));
  await settled();
  expect(asked).toHaveLength(1);
});

it('a sign-in page, an error or no answer leaves the kept file alone, and is asked again at the next signal', async () => {
  const url = '/ex/B/0.webp';
  kept.set(url, typed('kept', 'image/webp'));
  answers = [() => typed('<html>', 'text/html'), () => new Response('gone', { status: 404 }), () => Promise.reject(new TypeError('Load failed')), () => typed('fresh', 'image/webp')];
  replaceBrokenPhoto(url, win as unknown as Window);
  for (let n = 1; n <= 3; n++) {
    await settled();
    expect(asked).toHaveLength(n);
    expect(await body(url)).toBe('kept');
    win.dispatchEvent(new Event('online'));
  }
  await settled();
  expect(await body(url)).toBe('fresh');
});

it('a file deleted to make room is not brought back', async () => {
  replaceBrokenPhoto('/ex/C/0.webp', win as unknown as Window);
  await settled();
  expect(asked).toEqual([]);
  expect(kept.size).toBe(0);
});
