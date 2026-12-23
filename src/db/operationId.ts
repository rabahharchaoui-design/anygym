// One id per change operation (PLAN 2.0k), moved out of mutations.ts unchanged (size limit).
/**
 * A globally unique operation id (PLAN 2.0k): crypto.randomUUID(), else a version 4 UUID from
 * crypto.getRandomValues, else from Math.random. Never a clock plus a per tab counter, which two
 * tabs can share.
 */
export function operationId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  try {
    if (typeof c?.randomUUID === 'function') return c.randomUUID();
  } catch {
    /* insecure context: below */
  }
  const b = new Uint8Array(16);
  try {
    if (typeof c?.getRandomValues === 'function') c.getRandomValues(b);
    else throw new Error('no crypto');
  } catch {
    for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  }
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
