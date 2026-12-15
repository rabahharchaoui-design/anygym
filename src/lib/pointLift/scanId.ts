// The anonymous scan id (docs/point-and-lift.md, rate limits): random, made once and kept on the phone,
// no personal data. The worker counts scans per id as well as per hashed IP.

export const SCAN_ID_KEY = 'anygym.scanId';
export const SCAN_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

type KV = Pick<Storage, 'getItem' | 'setItem'>;

/** This phone's scan id, made the first time. Without storage, a fresh one each call (still anonymous). */
export function scanIdFrom(storage: KV | null, make: () => string = () => crypto.randomUUID()): string {
  try {
    const kept = storage?.getItem(SCAN_ID_KEY);
    if (kept && SCAN_ID_PATTERN.test(kept)) return kept;
    const id = make();
    storage?.setItem(SCAN_ID_KEY, id);
    return id;
  } catch {
    return make();
  }
}
