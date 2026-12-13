// POST /v1/recognize (docs/point-and-lift.md, Recognition): the app's cropped frame in, catalog ids,
// confidences and a box out. Same origin check, capped body and rate table as the reports. The photo
// is never stored or logged: the only log line is the guessed ids, their confidences and the timing.
import { parseAnswer } from '../../../src/lib/pointLift/answer';
import { MACHINE_IDS } from '../../../src/lib/pointLift/machines';
import { SCAN_ID_PATTERN } from '../../../src/lib/pointLift/scanId';
import type { Deps, Env } from './env';
import { allowedOrigins, corsHeaders, hashIp, json, readCapped, TooLarge } from './http';
import { RECOGNIZE } from './limits';
import { dayOf, hourOf, takeCount } from './store';
import { askVision, VisionTimeout } from './vision';

const DEFAULT_SALT = 'anygym-api';
// A JPEG's first bytes (FF D8 FF) in base64.
const JPEG_B64 = /^\/9j\/[A-Za-z0-9+/]*={0,2}$/;

type Body = { image: string; scanId: string };

function checkBody(v: unknown): Body | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const { image, scanId } = v as Record<string, unknown>;
  if (typeof image !== 'string' || image.length > RECOGNIZE.maxImageB64 || image.length % 4 !== 0 || !JPEG_B64.test(image)) return null;
  if (typeof scanId !== 'string' || !SCAN_ID_PATTERN.test(scanId)) return null;
  return { image, scanId };
}

/** Whichever limit is hit first: per hashed IP and per scan id, per hour and per day. */
async function withinLimits(env: Env, ipHash: string, scanId: string, now: Date): Promise<boolean> {
  const hour = hourOf(now);
  const day = dayOf(now);
  const checks = [
    takeCount(env.DB, `scan:ip:${ipHash}`, hour, RECOGNIZE.perHour),
    takeCount(env.DB, `scan:ip:${ipHash}`, day, RECOGNIZE.perDay),
    takeCount(env.DB, `scan:id:${scanId}`, hour, RECOGNIZE.perHour),
    takeCount(env.DB, `scan:id:${scanId}`, day, RECOGNIZE.perDay),
  ];
  return (await Promise.all(checks)).every(Boolean);
}

/** The one log line: ids, confidences, timing. Never the photo, the body, the IP or the scan id. */
function logScan(outcome: string, ms: number, guesses: { id: string; confidence: number }[] = []): void {
  console.log(JSON.stringify({ event: 'recognize', outcome, ms, ids: guesses.map((g) => g.id), confidences: guesses.map((g) => g.confidence) }));
}

export async function handleRecognize(req: Request, env: Env, deps: Deps): Promise<Response> {
  const origin = req.headers.get('Origin') ?? '';
  if (!allowedOrigins(env).has(origin)) return json(403, { error: 'origin' });
  const cors = corsHeaders(origin);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json(405, { error: 'method' }, { ...cors, Allow: 'POST, OPTIONS' });

  // No key yet: say so plainly, without reading the photo. The app shows its honest fallback.
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (!key) return json(503, { error: 'not configured' }, cors);

  let body: Body | null;
  try {
    body = checkBody(JSON.parse(await readCapped(req, RECOGNIZE.maxBodyBytes)));
  } catch (e) {
    if (e instanceof TooLarge) return json(413, { error: 'too large' }, cors);
    return json(400, { error: 'body' }, cors);
  }
  if (!body) return json(400, { error: 'body' }, cors);

  const now = deps.now();
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
  if (!(await withinLimits(env, await hashIp(ip, env.IP_SALT ?? DEFAULT_SALT), body.scanId, now))) {
    const retry = Math.max(1, Math.ceil((Date.parse(`${hourOf(now)}:00:00Z`) + 3_600_000 - now.getTime()) / 1000));
    return json(429, { error: 'rate' }, { ...cors, 'Retry-After': String(retry) });
  }

  const started = Date.now();
  let raw: unknown;
  try {
    raw = await askVision(key, body.image, deps);
  } catch (e) {
    const timedOut = e instanceof VisionTimeout;
    logScan(timedOut ? 'timeout' : 'upstream', Date.now() - started);
    return timedOut ? json(504, { error: 'timeout' }, cors) : json(502, { error: 'upstream' }, cors);
  }
  const answer = parseAnswer(raw, MACHINE_IDS);
  logScan('ok', Date.now() - started, answer.guesses);
  return json(200, answer, cors);
}
