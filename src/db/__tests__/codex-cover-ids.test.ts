import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from '../ids';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('newId', () => {
  it('uses the native UUID without drawing fallback bytes', () => {
    const randomUUID = vi.fn(() => 'native-id');
    const getRandomValues = vi.fn();
    vi.stubGlobal('crypto', { randomUUID, getRandomValues });
    expect(newId()).toBe('native-id');
    expect(randomUUID).toHaveBeenCalledOnce();
    expect(getRandomValues).not.toHaveBeenCalled();
  });

  it('sets UUID version and variant bits while retaining the secure random bytes', () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => { bytes.fill(255); return bytes; });
    vi.stubGlobal('crypto', { getRandomValues });
    expect(newId()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
    expect(getRandomValues).toHaveBeenCalledOnce();
  });

  it('uses random bytes and pads hexadecimal when crypto is absent', () => {
    vi.stubGlobal('crypto', undefined);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(newId()).toBe('00000000-0000-4000-8000-000000000000');
    expect(Math.random).toHaveBeenCalledTimes(16);
  });
});
