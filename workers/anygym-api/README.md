# anygym-api

The Cloudflare Worker behind AnyGym (SPEC 24 and docs/point-and-lift.md). The app calls only this Worker; it checks the origin, caps the body and rate limits every route.

| Route | What it does |
|---|---|
| `POST /feedback`, `POST /crash` | Problem reports and crash notes into the private D1 database `anygym-feedback`. |
| `POST /v1/recognize` | Point & Lift: a cropped, downscaled JPEG in, up to 3 machine ids from `data/machines.json` with confidences and a box out, as JSON. |

## Secrets

Secrets live only in the Worker, never in the repo, the app, a `VITE_` variable, a test or a log.

| Secret | Used by | Set with |
|---|---|---|
| `NTFY_TOPIC` | phone alerts for reports | `npx wrangler secret put NTFY_TOPIC` |
| `ANTHROPIC_API_KEY` | `POST /v1/recognize` (Claude Haiku vision) | `npx wrangler secret put ANTHROPIC_API_KEY` |
| `IP_SALT` (optional) | salting the IP hash for rate limits | `npx wrangler secret put IP_SALT` |

Without `ANTHROPIC_API_KEY`, `POST /v1/recognize` answers `503 {"error":"not configured"}` without reading the photo, and the app shows its honest error line with Pick from list. Never a fake result.

## Point & Lift privacy

- The photo is sent to the vision model and nowhere else. It is never stored (no D1 row, no KV, no R2) and never logged.
- The only log line per scan is the guessed ids, their confidences, the outcome and the time taken.
- Limits: 30 scans an hour and 200 a day, per salted IP hash and per anonymous scan id, whichever comes first (`src/limits.ts`). Over it: `429` with `Retry-After`.
- 5 s from the request reaching the model to the answer; slower is `504`.
- The model's answer is checked as strictly as the app checks it (`src/lib/pointLift/answer.ts`, shared): unknown ids dropped, confidences clamped to 0..1, at most 3 guesses, a box only when valid.

## Tests

`npm test` here (or the root `npm test`) runs `src/__tests__` over a fake D1 and a fake model. No network, no real key.
