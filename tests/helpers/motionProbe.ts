// PLAN MP1: records every animation a screen change or tap starts (CSS transitions, CSS animations,
// View Transition pseudo elements and WAAPI calls), with its timing and the properties its keyframes
// change, plus when the page had nothing finite left running ("settled"). Used by the MP1 audit walk
// and tests/motion-mp1.spec.ts. No sleeps: collect() waits on the recorder's own end.
import type { Page } from '../fixtures';

export type ProbeAnim = {
  kind: string;
  name: string;
  pseudo: string | null;
  target: string;
  duration: number;
  delay: number;
  /** When this one is done, from its start (delay, duration and iterations; Infinity for a loop). */
  end: number;
  /** ms after the probe started that this animation was first seen. */
  seenAt: number;
  easing: string;
  props: string[];
};
export type Probe = { anims: ProbeAnim[]; settledAt: number; gaps: number[] };

/** Every compositor property (individual transform properties count as transform). */
export const COMPOSITOR = new Set(['transform', 'opacity', 'translate', 'scale', 'rotate']);

/** Starts recording for up to `ms`; call the returned function to get what was seen. */
export async function probe(page: Page, ms = 900): Promise<() => Promise<Probe>> {
  await page.evaluate((span) => {
    const w = window as unknown as { __mp1: Probe & { done: boolean } };
    const seen = new WeakSet<Animation>();
    const rec = (w.__mp1 = { anims: [], settledAt: -1, gaps: [], done: false } as Probe & { done: boolean });
    const t0 = performance.now();
    const look = () => {
      for (const a of document.getAnimations()) {
        if (seen.has(a)) continue;
        seen.add(a);
        const e = a.effect as KeyframeEffect | null;
        const t = e?.getTiming();
        const el = e?.target as Element | null;
        const frames = e?.getKeyframes() ?? [];
        const props = new Set<string>();
        const skip = ['offset', 'computedOffset', 'easing', 'composite'];
        // A transform's 'none' and an identity matrix are the same picture (a press under Reduce Motion).
        const same = (p: string, v: unknown) => {
          if (p !== 'transform') return String(v);
          try {
            return new DOMMatrixReadOnly(String(v) === 'none' ? undefined : String(v)).toString();
          } catch {
            return String(v);
          }
        };
        for (const k of frames) for (const p of Object.keys(k)) if (!skip.includes(p) && new Set(frames.map((f) => same(p, (f as Record<string, unknown>)[p]))).size > 1) props.add(p.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`));
        // A CSS transition without readable keyframes still counts by its property.
        if ('transitionProperty' in a && !frames.length) props.add((a as CSSTransition).transitionProperty);
        const cls = el ? String((el.className as unknown as { baseVal?: string })?.baseVal ?? el.className ?? '').split(' ')[0] : '';
        const duration = Number(t?.duration ?? 0);
        const delay = Number(t?.delay ?? 0);
        rec.anims.push({
          kind: a.constructor.name,
          name: String((a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? '').replace(/^_(.+)_[a-z0-9]+_\d+$/, '$1'),
          pseudo: e?.pseudoElement ?? null,
          target: el ? `${el.tagName.toLowerCase()}${el.getAttribute('data-testid') ? `[${el.getAttribute('data-testid')}]` : ''}${cls ? `.${cls.replace(/^_?([\w-]+?)_[\w-]+$/, '$1')}` : ''}` : '',
          duration,
          delay,
          // Its whole run (Infinity for a loop such as a skeleton's shimmer: never a screen change).
          end: Number(e?.getComputedTiming().endTime ?? delay + duration),
          seenAt: Math.round(performance.now() - t0),
          easing: String(t?.easing && t.easing !== 'linear' ? t.easing : (frames[0]?.easing ?? t?.easing ?? '')),
          props: [...props],
        });
      }
    };
    const finiteRunning = () =>
      document.getAnimations().some((a) => {
        const end = a.effect?.getComputedTiming().endTime;
        // Loops (demo photos, a breathing dot) never settle; they are not a screen change.
        return Number.isFinite(Number(end)) && (a.playState === 'running' || a.pending);
      });
    let last = t0;
    const loop = (now: number) => {
      rec.gaps.push(now - last);
      last = now;
      look();
      const busy = finiteRunning() || !!document.documentElement.dataset.nav;
      if (busy) rec.settledAt = -1;
      else if (rec.settledAt < 0) rec.settledAt = Math.round(now - t0);
      if (now - t0 < span) requestAnimationFrame(loop);
      else rec.done = true;
    };
    look();
    requestAnimationFrame(loop);
  }, ms);
  return async () => {
    await page.waitForFunction(() => (window as unknown as { __mp1?: { done: boolean } }).__mp1?.done, null, { timeout: 15_000 });
    return page.evaluate(() => {
      const r = (window as unknown as { __mp1: Probe }).__mp1;
      return { anims: r.anims, settledAt: r.settledAt, gaps: r.gaps };
    });
  };
}

/** Longest end time among the animations (the whole change, in ms from its first frame). */
export const longest = (p: Probe, keep: (a: ProbeAnim) => boolean = () => true) => Math.max(0, ...p.anims.filter(keep).filter((a) => Number.isFinite(a.end)).map((a) => a.end));

/** Every animated property outside transform and opacity, as "target: prop". */
export const offCompositor = (p: Probe, keep: (a: ProbeAnim) => boolean = () => true) =>
  p.anims.filter(keep).flatMap((a) => a.props.filter((x) => !COMPOSITOR.has(x) && !x.startsWith('--')).map((x) => `${a.pseudo ?? a.target}: ${x}`));
