// PLAN POL1: the motion probe of tests/polish-pol1.spec.ts (what the page animates, how long, on what).
import type { Page } from '../fixtures';

/**
 * Records every WAAPI animation the page starts (what it animates, on what, how long) and, once a
 * frame, the skeleton on screen (window.__pol1). Installed before the app loads.
 */
export function installProbe() {
  type Rec = { props: string[]; ms: number; reveal: boolean; ghost: boolean; box: [number, number, number]; t: number; rest: boolean; fold: boolean };
  const w = window as unknown as { __pol1: { anims: Rec[]; skelFrames: number; skelBox: [number, number, number] | null; waitFrames: number; waitBox: [number, number, number] | null } };
  w.__pol1 = { anims: [], skelFrames: 0, skelBox: null, waitFrames: 0, waitBox: null } as typeof w.__pol1;
  const rel = (el: Element) => {
    const r = el.getBoundingClientRect();
    const m = el.closest('main')?.getBoundingClientRect();
    return { top: r.top - (m?.top ?? 0), left: r.left - (m?.left ?? 0), width: r.width };
  };
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (this: Element, frames: Keyframe[] | PropertyIndexedKeyframes | null, opts?: number | KeyframeAnimationOptions) {
    const list = Array.isArray(frames) ? frames : frames ? [frames as Keyframe] : [];
    const props = [...new Set(list.flatMap((f) => Object.keys(f).filter((k) => !['offset', 'easing', 'composite'].includes(k))))];
    const ms = typeof opts === 'number' ? opts : Number(opts?.duration ?? 0);
    // In the screen's own space (a tab's rise moves the whole layer while it lands).
    const r = rel(this);
    w.__pol1.anims.push({ props, ms, reveal: this.hasAttribute('data-revealing'), ghost: this.hasAttribute('data-reveal-ghost'), box: [Math.round(r.top), Math.round(r.left), Math.round(r.width)], t: performance.now(), rest: !!this.closest('[class*="restLine"]'), fold: this.hasAttribute('data-collapse-ghost') || this.hasAttribute('data-collapse-move') });
    return animate.call(this, frames, opts);
  };
  const tick = () => {
    const s = Array.from(document.querySelectorAll('main [data-skeleton]')).find((e) => !e.closest('[data-reveal-ghost]'));
    if (s && s.getBoundingClientRect().height > 0) {
      const r = rel(s);
      w.__pol1.skelFrames++;
      w.__pol1.skelBox = [Math.round(r.top), Math.round(r.left), Math.round(r.width)];
    }
    const ws = document.querySelector('[data-testid="screen-wait"] [data-skeleton]');
    if (ws) {
      w.__pol1.waitFrames++;
      // Its place at rest (MP1's entrance may still be lifting it in): the box the app hands over.
      if (!ws.getAnimations().some((a) => a.playState === 'running')) {
        const r = rel(ws);
        w.__pol1.waitBox = [Math.round(r.top), Math.round(r.left), Math.round(r.width)];
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
/** Holds the app's reads of `stores` (every store when empty) for `ms` (a side connection's empty readwrite transaction): a cold read, for sure. */
export const holdReads = (page: Page, stores: string[], ms: number) =>
  page.evaluate(
    ({ stores, ms }) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('anygym');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const names = stores.length ? stores : Array.from(db.objectStoreNames);
          const tx = db.transaction(names, 'readwrite');
          const end = performance.now() + ms;
          const spin = () => {
            if (performance.now() < end) tx.objectStore(names[0]!).count().onsuccess = spin;
          };
          spin();
          tx.oncomplete = () => db.close();
          resolve();
        };
      }),
    { stores, ms },
  );

export type Probe = { anims: { props: string[]; ms: number; reveal: boolean; ghost: boolean; fold: boolean; box: [number, number, number] }[]; skelFrames: number; skelBox: [number, number, number] | null; waitFrames: number; waitBox: [number, number, number] | null };
export const probe = (page: Page) => page.evaluate(() => (window as unknown as { __pol1: Probe }).__pol1);
export const resetProbe = (page: Page) =>
  page.evaluate(() => {
    const p = (window as unknown as { __pol1: Probe }).__pol1;
    p.anims = [];
    p.skelFrames = 0;
    p.skelBox = null;
  });

