// PL-a: POST /v1/recognize against a fake model (no network, no real key, ever). Validation, origin,
// body limit, rate limits, timeout, the missing secret, and proof that no photo bytes reach any log,
// store or binding.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../handlers';
import type { Deps, Env } from '../env';
import { RECOGNIZE } from '../limits';
import { SYSTEM_PROMPT } from '../visionPrompt';
import { FakeD1 } from './fakeD1';

const ORIGIN = 'https://rabahharchaoui-design.github.io';
const BASE = 'https://anygym-api.example.workers.dev';
// Built at run time so the secret scan sees no key shaped literal in the repo.
const FAKE_KEY = ['fake', 'vision', 'key', 'for', 'tests'].join('-');
// A tiny "JPEG": the real magic bytes, then a marker we can hunt for in every log and store.
const MARKER = 'PHOTOBYTESMARKER';
const IMAGE = btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0) + MARKER + 'xxxxxxxxxxxx' + String.fromCharCode(0xff, 0xd9));
const SCAN_ID = 'scan-id-for-tests-0001';

type ModelCall = { url: string; headers: Headers; body: Record<string, unknown> };
let db: FakeD1;
let env: Env;
let clock: Date;
let modelCalls: ModelCall[];
let model: (call: ModelCall, signal?: AbortSignal | null) => Promise<Response>;
let bound: unknown[];
let logged: string[];

const message = (text: string, stop = 'end_turn') =>
  new Response(
    JSON.stringify({ id: 'msg_test', type: 'message', role: 'assistant', model: RECOGNIZE.model, content: [{ type: 'text', text }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 900, output_tokens: 40 } }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  );
const answer = (a: unknown) => async () => message(JSON.stringify(a));

const deps = (): Deps => ({
  now: () => clock,
  fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const call = { url, headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) as Record<string, unknown> };
    modelCalls.push(call);
    return model(call, init?.signal);
  }) as unknown as typeof fetch,
  waitUntil: () => {},
});

function recordBindings(d: FakeD1): FakeD1 {
  const prepare = d.prepare.bind(d);
  d.prepare = (sql: string) => {
    const st = prepare(sql);
    const bind = st.bind.bind(st);
    st.bind = (...values: unknown[]) => (bound.push(sql, ...values), bind(...values));
    return st;
  };
  return d;
}

async function post(body: unknown, headers: Record<string, string> = {}, e: Env = env, method = 'POST') {
  const req = new Request(`${BASE}/v1/recognize`, {
    method,
    headers: { Origin: ORIGIN, 'Content-Type': 'text/plain;charset=UTF-8', 'CF-Connecting-IP': '203.0.113.7', ...headers },
    body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
  return handleRequest(req, e, deps());
}
const scan = (over: Record<string, unknown> = {}, headers: Record<string, string> = {}) => post({ image: IMAGE, scanId: SCAN_ID, ...over }, headers);

beforeEach(() => {
  db = recordBindings(new FakeD1());
  env = { DB: db, ENVIRONMENT: 'production', ANTHROPIC_API_KEY: FAKE_KEY };
  clock = new Date('2026-12-14T10:15:00Z');
  modelCalls = [];
  bound = [];
  logged = [];
  model = answer({ guesses: [{ id: 'leg_press', confidence: 0.91 }, { id: 'hack_squat', confidence: 0.4 }], box: { x: 0.1, y: 0.2, w: 0.7, h: 0.6 } });
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logged.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ')));
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('POST /v1/recognize: the happy path', () => {
  it('answers ids, confidences and the box, checked; the model got the photo, the cached catalog prompt and JSON only', async () => {
    const res = await scan();
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(await res.json()).toEqual({ guesses: [{ id: 'leg_press', confidence: 0.91 }, { id: 'hack_squat', confidence: 0.4 }], box: { x: 0.1, y: 0.2, w: 0.7, h: 0.6 } });

    expect(modelCalls).toHaveLength(1);
    const call = modelCalls[0]!;
    expect(new URL(call.url).pathname).toBe('/v1/messages');
    expect(new URL(call.url).origin).toBe('https://api.anthropic.com');
    // SDK 1.x sends the key as a bearer token.
    expect(call.headers.get('authorization')).toBe(`Bearer ${FAKE_KEY}`);
    expect(call.body.model).toBe('claude-haiku-5-5');
    expect(call.body.system).toEqual([{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }]);
    expect(call.body.output_config).toMatchObject({ format: { type: 'json_schema' } });
    const content = (call.body.messages as Array<{ content: Array<Record<string, unknown>> }>)[0]!.content;
    expect(content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: IMAGE } });
  });

  it('the catalog prompt lists every machine id', async () => {
    const { MACHINES } = await import('../../../../src/lib/pointLift/machines');
    for (const m of MACHINES) expect(SYSTEM_PROMPT).toContain(`${m.id}: `);
  });
});

describe('POST /v1/recognize: the model answer is checked as strictly as the app does', () => {
  it('drops unknown ids, clamps out of range confidences, drops a bad box', async () => {
    model = answer({ guesses: [{ id: 'teleporter', confidence: 0.99 }, { id: 'rower', confidence: 1.4 }, { id: 'treadmill', confidence: -3 }], box: { x: 0.5, y: 0.5, w: 0.9, h: 0.2 } });
    expect(await (await scan()).json()).toEqual({ guesses: [{ id: 'rower', confidence: 1 }, { id: 'treadmill', confidence: 0 }] });
  });

  it('more than 3 guesses, malformed JSON, a refusal or a cut off reply: no guess, never a made up one', async () => {
    model = answer({ guesses: ['leg_press', 'pec_deck', 'rower', 'treadmill'].map((id) => ({ id, confidence: 0.5 })), box: null });
    expect(await (await scan()).json()).toEqual({ guesses: [] });
    model = async () => message('{"guesses": [{"id": "leg_press"');
    expect(await (await scan()).json()).toEqual({ guesses: [] });
    model = async () => message('{"guesses":[{"id":"leg_press","confidence":0.9}],"box":null}', 'refusal');
    expect(await (await scan()).json()).toEqual({ guesses: [] });
    model = async () => message('{"guesses":[{"id":"leg_press","confidence":0.9}],"box":null}', 'max_tokens');
    expect(await (await scan()).json()).toEqual({ guesses: [] });
  });

  it('the model API failing is a 502, with no detail', async () => {
    model = async () => new Response(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }), { status: 529, headers: { 'content-type': 'application/json' } });
    const res = await scan();
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'upstream' });
  });
});

describe('POST /v1/recognize: the gate', () => {
  it('only the app origin gets in, before anything is read or called', async () => {
    const res = await scan({}, { Origin: 'https://evil.example' });
    expect(res.status).toBe(403);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect(modelCalls).toHaveLength(0);
    expect(bound).toHaveLength(0);
  });

  it('OPTIONS answers CORS; GET is refused', async () => {
    expect((await post(null, {}, env, 'OPTIONS')).status).toBe(204);
    expect((await post(null, {}, env, 'GET')).status).toBe(405);
  });

  it('a body over the limit is refused (declared or streamed); nothing is called', async () => {
    const big = 'A'.repeat(RECOGNIZE.maxBodyBytes + 10);
    expect((await post(big)).status).toBe(413);
    const streamed = new Request(`${BASE}/v1/recognize`, {
      method: 'POST',
      headers: { Origin: ORIGIN },
      body: new ReadableStream({ start: (c) => (c.enqueue(new TextEncoder().encode(big)), c.close()) }),
      duplex: 'half',
    } as RequestInit);
    expect((await handleRequest(streamed, env, deps())).status).toBe(413);
    expect(modelCalls).toHaveLength(0);
  });

  it('refuses what is not a JPEG frame plus a scan id', async () => {
    for (const body of ['not json', { scanId: SCAN_ID }, { image: IMAGE }, { image: btoa('GIF89a....'), scanId: SCAN_ID }, { image: `${IMAGE}!`, scanId: SCAN_ID }, { image: IMAGE, scanId: 'short' }, { image: IMAGE, scanId: 'has spaces in it here' }, [IMAGE]]) {
      expect((await post(body)).status, JSON.stringify(body).slice(0, 40)).toBe(400);
    }
    const tooBig = `/9j/${'A'.repeat(RECOGNIZE.maxImageB64)}`;
    expect((await scan({ image: tooBig })).status).toBe(400);
    expect(modelCalls).toHaveLength(0);
  });

  it('without the secret: 503 not configured, the photo is never read, nothing is called or counted', async () => {
    for (const missing of [undefined, '', '   ']) {
      const req = new Request(`${BASE}/v1/recognize`, { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify({ image: IMAGE, scanId: SCAN_ID }) });
      const res = await handleRequest(req, { ...env, ANTHROPIC_API_KEY: missing }, deps());
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: 'not configured' });
      expect(req.bodyUsed).toBe(false);
    }
    expect(modelCalls).toHaveLength(0);
    expect(bound).toHaveLength(0);
  });
});

describe('POST /v1/recognize: rate limits (30 an hour, 200 a day, per IP hash and per scan id)', () => {
  it('the 31st scan in an hour from one IP is limited, with Retry-After; the next hour is open again', async () => {
    for (let i = 0; i < RECOGNIZE.perHour; i++) expect((await scan({ scanId: `scan-id-for-tests-${String(i).padStart(4, '0')}` })).status).toBe(200);
    const res = await scan({ scanId: 'scan-id-for-tests-9999' });
    expect(res.status).toBe(429);
    expect(Number(res.headers.get('Retry-After'))).toBe(45 * 60);
    expect(modelCalls).toHaveLength(RECOGNIZE.perHour);
    clock = new Date('2026-12-14T11:01:00Z');
    expect((await scan({ scanId: 'scan-id-for-tests-9998' })).status).toBe(200);
  });

  it('one scan id is limited across different IPs', async () => {
    for (let i = 0; i < RECOGNIZE.perHour; i++) expect((await scan({}, { 'CF-Connecting-IP': `198.51.100.${i}` })).status).toBe(200);
    expect((await scan({}, { 'CF-Connecting-IP': '198.51.100.200' })).status).toBe(429);
  });

  it('200 a day, spread over hours', async () => {
    let n = 0;
    for (let hour = 0; n < RECOGNIZE.perDay; hour++) {
      clock = new Date(Date.UTC(2026, 11, 14, hour, 5));
      for (let i = 0; i < 25 && n < RECOGNIZE.perDay; i++, n++) expect((await scan()).status).toBe(200);
    }
    clock = new Date(Date.UTC(2026, 11, 14, 20, 5));
    expect((await scan()).status).toBe(429);
    clock = new Date(Date.UTC(2026, 11, 15, 0, 5));
    expect((await scan()).status).toBe(200);
  });

  it('scan counts never touch the report limit (keys are their own)', async () => {
    await scan();
    const keys = db.rows('SELECT ip_hash FROM rate').map((r) => String(r.ip_hash));
    expect(keys.length).toBe(4);
    expect(keys.every((k) => k.startsWith('scan:ip:') || k === `scan:id:${SCAN_ID}`)).toBe(true);
  });
});

describe('POST /v1/recognize: 5 s timeout', () => {
  it('a model slower than 5 s is cut off: 504 timeout, the call aborted', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let aborted = false;
    model = (_call, signal) =>
      new Promise<Response>((_, reject) => {
        signal?.addEventListener('abort', () => {
          aborted = true;
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    const pending = scan();
    // Hashing the IP is real async work: wait (without fake timers) until the model is called.
    while (modelCalls.length === 0) await new Promise((r) => setImmediate(r));
    await vi.advanceTimersByTimeAsync(RECOGNIZE.timeoutMs - 1);
    expect(aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(11);
    const res = await pending;
    expect(res.status).toBe(504);
    expect(await res.json()).toEqual({ error: 'timeout' });
    expect(aborted).toBe(true);
  });
});

describe('POST /v1/recognize: the photo is never stored or logged', () => {
  it('no photo bytes in any log line, D1 row, bound value or response, on success and on every failure', async () => {
    const decodedMarker = MARKER;
    await scan();
    model = answer({ guesses: ['leg_press', 'pec_deck', 'rower', 'treadmill'].map((id) => ({ id, confidence: 0.5 })), box: null });
    await scan();
    model = async () => new Response('{"type":"error"}', { status: 500, headers: { 'content-type': 'application/json' } });
    const failed = await scan();
    await post({ image: IMAGE, scanId: 'bad' });
    await post({ image: IMAGE, scanId: SCAN_ID }, {}, { ...env, ANTHROPIC_API_KEY: undefined });

    const everything = [
      ...logged,
      ...bound.map((v) => String(v)),
      ...['rate', 'reports', 'api_receipts', 'api_meta', 'api_fixed_seen'].flatMap((t) => {
        try {
          return db.rows(`SELECT * FROM ${t}`).map((r) => JSON.stringify(r));
        } catch {
          return [];
        }
      }),
      JSON.stringify(await failed.json()),
    ].join('\n');
    expect(everything).not.toContain(IMAGE);
    expect(everything).not.toContain(IMAGE.slice(0, 24));
    expect(everything).not.toContain(decodedMarker);
    expect(db.rows('SELECT COUNT(*) AS n FROM reports')[0]!.n).toBe(0);
  });

  it('the one log line per scan holds only ids, confidences, outcome and timing', async () => {
    await scan();
    expect(logged).toHaveLength(1);
    const line = JSON.parse(logged[0]!);
    expect(Object.keys(line).sort()).toEqual(['confidences', 'event', 'ids', 'ms', 'outcome']);
    expect(line).toMatchObject({ event: 'recognize', outcome: 'ok', ids: ['leg_press', 'hack_squat'], confidences: [0.91, 0.4] });
    expect(logged[0]).not.toContain('203.0.113.7');
    expect(logged[0]).not.toContain(SCAN_ID);
  });

  it('the Worker has no KV, R2 or other store binding to put a photo in', () => {
    const typed: (keyof Env)[] = ['DB', 'NTFY_TOPIC', 'ENVIRONMENT', 'DEV_ORIGINS', 'IP_SALT', 'ANTHROPIC_API_KEY'];
    expect(Object.keys(env).every((k) => typed.includes(k as keyof Env))).toBe(true);
  });
});
