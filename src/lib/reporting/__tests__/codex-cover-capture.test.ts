import { afterEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  enqueue: vi.fn(async () => true), drain: vi.fn(async () => {}), fresh: vi.fn(async () => true),
  noteRoute: vi.fn(), installConsoleRing: vi.fn(), pushError: vi.fn(),
}));
vi.mock('../../../db/reports', () => ({ enqueueCrash: mocks.enqueue }));
vi.mock('../preferences', () => ({ crashReports: { fresh: mocks.fresh } }));
vi.mock('../transport', () => ({ transport: { drain: mocks.drain } }));
vi.mock('../diagnostics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../diagnostics')>()),
  noteRoute: mocks.noteRoute, installConsoleRing: mocks.installConsoleRing, pushError: mocks.pushError,
}));
import { buildCrash, captureCrash, installReporting } from '../capture';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('uses a fallback app frame for a browser error and strips private text', () => {
  vi.stubGlobal('window', { location: { hash: '#/today', origin: 'https://example.test' } });
  const payload = buildCrash('Script error.', 'at https://example.test/anygym/assets/index-Ab12Cd34.js:12:34')!;
  expect(payload.stack).toBe('index-Ab12Cd34.js:12:34');
  expect(payload.message).toContain('index-Ab12Cd34.js:12:34');
  expect(JSON.stringify(payload)).not.toContain('example.test');
  expect(buildCrash('Script error.')).toBeNull();
});

it('does not drain when enqueue rejects or says the signature is a duplicate', async () => {
  mocks.fresh.mockResolvedValue(true);
  mocks.enqueue.mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('storage unavailable'));
  expect(await captureCrash('one')).toBe(false);
  expect(await captureCrash('two')).toBe(false);
  expect(mocks.drain).not.toHaveBeenCalled();
});

it('installs listeners once and drains on startup, online and visible return', async () => {
  vi.useFakeTimers();
  const win = new EventTarget() as EventTarget & { location: { hash: string }; setTimeout: typeof setTimeout };
  win.location = { hash: '#/today' };
  win.setTimeout = setTimeout;
  const doc = new EventTarget() as EventTarget & { visibilityState: string };
  doc.visibilityState = 'hidden';
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  installReporting();
  installReporting();
  expect(mocks.installConsoleRing).toHaveBeenCalledOnce();
  expect(mocks.noteRoute).toHaveBeenCalledWith('#/today');
  win.location.hash = '#/run';
  win.dispatchEvent(new Event('hashchange'));
  expect(mocks.noteRoute).toHaveBeenLastCalledWith('#/run');
  doc.dispatchEvent(new Event('visibilitychange'));
  expect(mocks.drain).not.toHaveBeenCalled();
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  win.dispatchEvent(new Event('online'));
  await vi.advanceTimersByTimeAsync(1500);
  expect(mocks.drain).toHaveBeenCalledTimes(3);
  expect(mocks.drain).toHaveBeenCalledWith(true);
});
