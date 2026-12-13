// PL-a: the anonymous scan id is made once and kept; nothing else is written.
import { describe, expect, it } from 'vitest';
import { SCAN_ID_KEY, scanIdFrom } from '../scanId';

const store = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('scanIdFrom', () => {
  it('makes a random id once, then keeps it', () => {
    const s = store();
    const a = scanIdFrom(s);
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(scanIdFrom(s)).toBe(a);
    expect([...s.m.keys()]).toEqual([SCAN_ID_KEY]);
  });

  it('replaces a damaged id; works without storage or when storage throws', () => {
    const s = store();
    s.m.set(SCAN_ID_KEY, 'bad id!');
    expect(scanIdFrom(s, () => 'fresh-id-000000000000')).toBe('fresh-id-000000000000');
    expect(scanIdFrom(null, () => 'no-storage-0000000000')).toBe('no-storage-0000000000');
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => {} };
    expect(scanIdFrom(broken, () => 'thrown-000000000000000')).toBe('thrown-000000000000000');
  });
});
