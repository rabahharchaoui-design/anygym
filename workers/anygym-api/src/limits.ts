// SPEC 24 abuse limits and field bounds, in one place.

export const PROD_ORIGIN = 'https://rabahharchaoui-design.github.io';
export const MAX_BODY_BYTES = 1_000_000;
export const RATE_PER_HOUR = 20;
export const PUSHES_PER_HOUR = 10;

/** Point & Lift (docs/point-and-lift.md): POST /v1/recognize. */
export const RECOGNIZE = {
  /** The JSON body: a 512 px JPEG at about 0.7 is 30 to 80 KB, so about 110 KB as base64; room to spare. */
  maxBodyBytes: 300_000,
  maxImageB64: 290_000,
  /** Scans per hashed IP and per anonymous scan id, whichever is hit first. */
  perHour: 30,
  perDay: 200,
  /** From the request reaching the model to its answer; the app gives up at 5 s too. */
  timeoutMs: 5000,
  /** Claude Haiku vision, the doc's default provider. */
  model: 'claude-haiku-5-5',
  maxTokens: 400,
} as const;

export const MAX = {
  message: 4000,
  crashMessage: 500,
  stack: 4000,
  signature: 300,
  route: 200,
  errors: 20,
  errorText: 500,
  /** Base64 of a JPEG of about 300 KB, with headroom. */
  screenshotB64: 450_000,
} as const;
