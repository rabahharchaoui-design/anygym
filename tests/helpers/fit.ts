// PLAN FIT2 (the owner, Dec 17, FIT-ALL): how much a screen scrolls, whether its primary button shows on the
// first screen, and whether any content ends under a pinned bar. Shared by the audit
// (tests/fit-audit-fit2.spec.ts) and the no-scroll checks (tests/fit-fit2.spec.ts).
//
// The scroll container: the top sheet's (role="dialog") own scroller when a sheet is open, else the
// shell's page scroller ([data-scroller]), else the tallest scrolling element, else the document.
// "Content height" is where the last piece of content ends (text, controls, pictures, cards with a
// fill or border) plus the scroller's bottom padding: the shell pads every tab page to 100% + 32 px
// on purpose (the iOS rubber band), so its raw scrollHeight is never below that and says nothing
// about whether anything is hidden. Both numbers are kept; the check uses the content height.
// Pinned bars: anything fixed, sticky or absolute that is anchored to the bottom edge of the screen
// (or of the scroller) and spans most of its width (the tab bar, a pinned call to action, the finish
// bar, a resume bar). Under a sheet only the sheet's own bars count.
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { test, type Locator, type Page } from '../fixtures';

export const FIT_PHONES = ['iPhone SE', 'iPhone 15', 'iPhone 17 Pro Max'];
export const fitPhone = () => test.info().project.name;
export const fitDevice = () => fitPhone().replace(/ /g, '-');
// the owner asked for these three phones only; the other projects skip with the reason naming them.
export const onlyFitPhones = () => test.skip(!FIT_PHONES.includes(fitPhone()), `runs in ${FIT_PHONES.join(', ')}`);

export type FitRead = {
  scroller: string;
  scrollHeight: number;
  clientHeight: number;
  content: number;
  barTop: number;
  bars: string[];
  primary: { label: string; top: number; bottom: number; shown: boolean; why?: string } | null;
  under: string[];
  /** The first screen pieces asked for (MAY SCROLL screens whose decision must be on the first screen). */
  first?: { label: string; bottom: number; limit: number; shown: boolean }[];
};

type Args = { primarySel: string | null; scope: string | null };

/** Runs in the page. `primarySel` is a marker attribute put on the primary button by `measureFit`. */
function readFit({ primarySel, scope }: Args): FitRead {
  const H = innerHeight;
  const W = innerWidth;
  const r1 = (n: number) => Math.round(n);
  const visible = (el: Element) => {
    for (let e: Element | null = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
    }
    return true;
  };
  const label = (el: Element) => {
    const t = el.getAttribute('data-testid');
    const words = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32);
    return `${el.tagName.toLowerCase()}${t ? `[${t}]` : ''}${words ? ` "${words}"` : ''}`;
  };
  const dialogs = [...document.querySelectorAll('[role="dialog"]')].filter(visible);
  const dialog = dialogs.length ? dialogs[dialogs.length - 1]! : null;
  const root: Element = (scope && document.querySelector(scope)) || dialog || document.body;
  const overflowsY = (el: Element) => {
    const s = getComputedStyle(el);
    return (s.overflowY === 'auto' || s.overflowY === 'scroll') && el.clientHeight > 0;
  };
  // The scroller.
  let scroller: HTMLElement;
  if (dialog && !scope) {
    const cands = [dialog, ...dialog.querySelectorAll('*')].filter((e) => overflowsY(e) && visible(e) && e.clientHeight >= dialog.clientHeight * 0.4) as HTMLElement[];
    cands.sort((a, b) => b.scrollHeight - b.clientHeight - (a.scrollHeight - a.clientHeight) || b.clientHeight - a.clientHeight);
    scroller = cands[0] ?? (dialog as HTMLElement);
  } else {
    const shell = [...root.querySelectorAll<HTMLElement>('[data-scroller]')].filter(visible).pop();
    if (shell) scroller = shell;
    else {
      const cands = [root as HTMLElement, ...root.querySelectorAll<HTMLElement>('*')].filter((e) => overflowsY(e) && visible(e) && e.clientHeight >= H * 0.4);
      cands.sort((a, b) => b.scrollHeight - b.clientHeight - (a.scrollHeight - a.clientHeight) || b.clientHeight - a.clientHeight);
      scroller = cands[0] ?? (document.scrollingElement as HTMLElement);
    }
  }
  const isDoc = scroller === document.scrollingElement;
  const scRect = () => (isDoc ? { top: 0, bottom: H } : scroller.getBoundingClientRect());
  // The pinned bars.
  const barScope: Element = dialog && !scope ? dialog : document.body;
  const bars = [...barScope.querySelectorAll<HTMLElement>('*')].filter((el) => {
    if (el === dialog || !visible(el)) return false;
    const s = getComputedStyle(el);
    if (!['fixed', 'sticky', 'absolute'].includes(s.position)) return false;
    const r = el.getBoundingClientRect();
    if (r.height < 30 || r.height > H * 0.45 || r.width < W * 0.6) return false;
    if (el.contains(scroller) || el.closest('[aria-hidden="true"]')) return false;
    const edge = Math.min(H, scRect().bottom);
    return r.bottom >= edge - 2 && r.top < edge;
  });
  // A bar inside another bar is the same bar.
  const topBars = bars.filter((b) => !bars.some((o) => o !== b && o.contains(b)));
  const viewBottom = Math.min(H, scRect().bottom);
  const barTop = Math.min(viewBottom, ...topBars.map((b) => b.getBoundingClientRect().top));
  const inBar = (el: Element) => topBars.some((b) => b.contains(el));
  const isLeaf = (el: Element) => /^(button|a|input|select|textarea|img|svg|canvas|video|progress)$/i.test(el.tagName) || el.getAttribute('role') === 'button' || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
  // The content pieces of the scroller: words, controls, pictures and filled or bordered boxes.
  const content = () =>
    [...scroller.querySelectorAll<HTMLElement>('*')].filter((el) => {
      if (inBar(el)) return false;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || !visible(el)) return false;
      if (isLeaf(el)) return true;
      if (r.height >= scroller.clientHeight * 0.9) return false;
      const bg = s.backgroundColor;
      const filled = bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg);
      return filled || parseFloat(s.borderBottomWidth) > 0;
    });
  /** The part of `el` not cut off by an ancestor below the scroller that clips. */
  const clipped = (el: Element) => {
    const r = el.getBoundingClientRect();
    let { top, bottom } = r;
    let hard = r.bottom;
    for (let p = el.parentElement; p && p !== scroller; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowY !== 'visible' || s.overflowX !== 'visible') {
        const q = p.getBoundingClientRect();
        top = Math.max(top, q.top);
        bottom = Math.min(bottom, q.bottom);
        // A clip that cannot be scrolled (hidden or clip, not a scroller of its own) hides for good.
        if (!/auto|scroll/.test(s.overflowY)) hard = Math.min(hard, q.bottom);
      }
    }
    return { top, bottom, hard };
  };
  const savedTop = scroller.scrollTop;
  const savedBehavior = scroller.style.scrollBehavior;
  scroller.style.scrollBehavior = 'auto';
  scroller.scrollTop = 0;
  // The content height, at the top.
  // The scroller's bottom padding counts in full only when a bar is there to keep clear of: a pushed
  // screen keeps the hidden tab bar's room, which is empty, so only a normal margin of it counts.
  const padAll = isDoc ? 0 : parseFloat(getComputedStyle(scroller).paddingBottom) || 0;
  const pad = topBars.length ? padAll : Math.min(padAll, 16);
  const top0 = isDoc ? 0 : scRect().top;
  /** In a fixed or absolute frame inside the scroller: drawn where it is, never scrolled to. */
  const framed = (el: Element) => {
    for (let p: Element | null = el; p && p !== scroller; p = p.parentElement) if (/fixed|absolute/.test(getComputedStyle(p).position)) return true;
    return false;
  };
  let last = 0;
  for (const el of content()) {
    if (framed(el)) continue;
    const c = clipped(el);
    if (c.bottom - c.top <= 0) continue;
    last = Math.max(last, c.bottom - top0 + scroller.scrollTop);
  }
  const contentHeight = Math.min(r1(last + pad), scroller.scrollHeight);
  // The primary button on the first screen.
  let primary: FitRead['primary'] = null;
  if (primarySel) {
    const el = document.querySelector(primarySel);
    if (!el) primary = { label: primarySel, top: -1, bottom: -1, shown: false, why: 'not found' };
    else {
      const r = el.getBoundingClientRect();
      // In a bar, or outside the scroller (a sheet's pinned footer): only the screen's edge limits it.
      const limit = inBar(el) || !scroller.contains(el) ? H : barTop;
      const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
      const covered = !hit || !(hit === el || el.contains(hit) || hit.contains(el));
      const why = r.bottom > limit + 0.5 ? `ends ${r1(r.bottom)} below ${r1(limit)}` : r.top < 0 ? 'above the top' : covered ? `covered by ${hit ? label(hit) : 'nothing'}` : undefined;
      primary = { label: label(el), top: r1(r.top), bottom: r1(r.bottom), shown: !why, why };
    }
  }
  // The first screen pieces, still at the top: fully drawn above the bars and inside the scroller.
  const first = [...document.querySelectorAll('[data-fit-first]')].map((el) => {
    const r = el.getBoundingClientRect();
    const limit = inBar(el) || !scroller.contains(el) ? H : Math.min(barTop, viewBottom);
    return { label: label(el).slice(0, 40), bottom: r1(r.bottom), limit: r1(limit), shown: r.height > 0 && r.top >= -0.5 && r.bottom <= limit + 0.5 };
  });
  // Scrolled to the end: every piece of content must end above the bars (and inside the scroller).
  scroller.scrollTop = scroller.scrollHeight;
  // A tall frame inside that scrolls on its own (the Run tab's controls at large text) goes to its end too.
  const inner = [...scroller.querySelectorAll<HTMLElement>('*')].filter((e) => overflowsY(e) && e.scrollHeight > e.clientHeight + 1 && e.clientHeight >= H * 0.4);
  const innerTops = inner.map((e) => e.scrollTop);
  for (const e of inner) e.scrollTop = e.scrollHeight;
  const under: string[] = [];
  const limitEnd = Math.min(barTop, viewBottom);
  for (const el of content()) {
    // Only words, controls and pictures count here: a backdrop (a map, a panel's fill) may run on under a bar.
    if (!isLeaf(el) || el.getBoundingClientRect().height > H * 0.4) continue;
    const c = clipped(el);
    if (c.bottom - c.top <= 0) continue;
    // Words or a control cut short by a frame that clips them: hidden, as if under a bar.
    const r = el.getBoundingClientRect();
    if (c.hard < r.bottom - 4 && c.hard > r.top && c.bottom < limitEnd - 1) under.push(`${label(el)} cut off at ${r1(c.bottom)} (ends ${r1(r.bottom)})`);
    else if (c.bottom > limitEnd + 1) under.push(`${label(el)} ends ${r1(c.bottom)} > ${r1(limitEnd)}`);
  }
  inner.forEach((e, i) => (e.scrollTop = innerTops[i]!));
  scroller.scrollTop = savedTop;
  scroller.style.scrollBehavior = savedBehavior;
  const name = isDoc ? 'document' : label(scroller).slice(0, 40);
  return {
    scroller: name,
    scrollHeight: scroller.scrollHeight,
    clientHeight: isDoc ? H : scroller.clientHeight,
    content: contentHeight,
    barTop: r1(barTop),
    bars: topBars.map((b) => label(b).slice(0, 40)),
    primary,
    under: under.slice(0, 6),
    first,
  };
}

/** Everything still: no view transition, no running animation in the top layer, nothing moving for 150 ms. */
export async function fitSettled(page: Page) {
  // The arrival guard (a transparent tap shield while a push settles) is not a cover.
  await page.getByTestId('arrival-guard').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  await page.waitForFunction(() => !document.documentElement.dataset.nav, null, { timeout: 5000 }).catch(() => {});
  await page
    .waitForFunction(
      () =>
        new Promise<boolean>((resolve) => {
          const at = () => [...document.querySelectorAll('button, a[href], [role="dialog"], h1, h2')].map((e) => { const r = e.getBoundingClientRect(); return `${r.x},${r.y},${r.width},${r.height}`; }).join('|');
          const a = at();
          setTimeout(() => resolve(at() === a), 150);
        }),
      null,
      { timeout: 5000 },
    )
    .catch(() => {});
}

/** Reads the fit of the screen as it is now. */
export async function measureFit(page: Page, opts: { primary?: Locator; scope?: string; first?: Locator[] } = {}): Promise<FitRead> {
  await fitSettled(page);
  for (const l of opts.first ?? []) await l.first().evaluate((el) => el.setAttribute('data-fit-first', ''), undefined, { timeout: 3000 }).catch(() => {});
  let primarySel: string | null = null;
  if (opts.primary) {
    const found = await opts.primary.first().evaluate((el) => el.setAttribute('data-fit-primary', ''), undefined, { timeout: 3000 }).then(() => true).catch(() => false);
    primarySel = found ? '[data-fit-primary]' : null;
    if (!found) {
      const r = await page.evaluate(readFit, { primarySel: null, scope: opts.scope ?? null });
      return { ...r, primary: { label: String(opts.primary), top: -1, bottom: -1, shown: false, why: 'not found' } };
    }
  }
  const r = await page.evaluate(readFit, { primarySel, scope: opts.scope ?? null });
  await page.evaluate(() => document.querySelectorAll('[data-fit-primary], [data-fit-first]').forEach((e) => (e.removeAttribute('data-fit-primary'), e.removeAttribute('data-fit-first'))));
  // A piece that was not found is not on the first screen.
  const missing = (opts.first?.length ?? 0) - (r.first?.length ?? 0);
  for (let i = 0; i < missing; i++) r.first!.push({ label: 'not found', bottom: -1, limit: -1, shown: false });
  return r;
}

/** Fits: nothing to scroll, the primary (if any) fully shown above the bars, nothing under a bar. */
export const fits = (r: FitRead) => r.content <= r.clientHeight + 1 && (!r.primary || r.primary.shown) && r.under.length === 0;

/** At the largest text: scrolling is allowed; nothing under a bar and the primary reachable. */
export const fitsLargest = (r: FitRead) => r.under.length === 0;

/** The phone's largest text (every size and line height x1.3, read before any is changed), undone by the returned function. */
export async function largestTextFor(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll<HTMLElement>('body *')).map((el) => {
      const s = getComputedStyle(el);
      return { el, size: parseFloat(s.fontSize), line: parseFloat(s.lineHeight) };
    });
    for (const { el, size, line } of all) {
      el.dataset.fitFont = el.style.fontSize || '-';
      el.dataset.fitLine = el.style.lineHeight || '-';
      el.style.fontSize = `${size * 1.3}px`;
      if (Number.isFinite(line)) el.style.lineHeight = `${line * 1.3}px`;
    }
  });
  return () =>
    page.evaluate(() => {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('[data-fit-font]'))) {
        el.style.fontSize = el.dataset.fitFont === '-' ? '' : el.dataset.fitFont!;
        el.style.lineHeight = el.dataset.fitLine === '-' ? '' : el.dataset.fitLine!;
        delete el.dataset.fitFont;
        delete el.dataset.fitLine;
      }
    });
}

export type Kind = 'MUST FIT' | 'MAY SCROLL';
export type AuditRow = { screen: string; kind: Kind; why: string; phone: string; read: FitRead | null; largest?: FitRead | null; note?: string };

const LABEL = () => process.env.FIT_LABEL ?? 'before';
export const auditFile = () => `reports/fit/audit-${LABEL()}.jsonl`;

/**
 * The audit's one step: measure (and at the largest text for MUST FIT screens), write one line, and
 * with SHOTS_EVIDENCE=1 a picture of a MUST FIT screen that does not fit (before) or of one that had a
 * before picture (after).
 */
export async function audit(page: Page, screen: string, kind: Kind, why: string, opts: { primary?: Locator; scope?: string; largest?: boolean; first?: Locator[] } = {}) {
  const read = await measureFit(page, opts);
  let largest: FitRead | null = null;
  if (kind === 'MUST FIT' && opts.largest !== false) {
    const undo = await largestTextFor(page);
    largest = await measureFit(page, opts);
    await undo();
  }
  const row: AuditRow = { screen, kind, why, phone: fitPhone(), read, largest };
  mkdirSync('reports/fit', { recursive: true });
  appendFileSync(auditFile(), `${JSON.stringify(row)}\n`);
  console.log(`FIT2 ${fitPhone()} ${screen}: content ${read.content}/${read.clientHeight} primary ${read.primary ? (read.primary.shown ? 'shown' : read.primary.why) : '-'} under ${read.under.length}`);
  await fitShot(page, screen, kind === 'MUST FIT' && !fits(read));
  if (process.env.FIT_DEBUG_SHOTS) await page.screenshot({ path: `${process.env.FIT_DEBUG_SHOTS}/${screen.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${fitDevice()}.png` });
  return read;
}

/** reports/fit/<screen>-<before|after>-<phone>.png, evidence runs only. */
export async function fitShot(page: Page, screen: string, failed: boolean) {
  if (process.env.SHOTS_EVIDENCE !== '1' || !process.env.FIT_SHOTS) return;
  const label = LABEL();
  const slug = screen.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  // FIT_SHOT_ALSO: a pattern of more screens to picture both times (the ones a shared change touched).
  const also = !!process.env.FIT_SHOT_ALSO && new RegExp(process.env.FIT_SHOT_ALSO).test(slug);
  const take = also || (label === 'before' ? failed : FIT_PHONES.some((p) => existsSync(`reports/fit/${slug}-before-${p.replace(/ /g, '-')}.png`)));
  if (take) await page.screenshot({ path: `reports/fit/${slug}-${label}-${fitDevice()}.png` });
}

/** Records a screen that could not be reached, with why (never a guessed number). */
export function notMeasured(screen: string, kind: Kind, why: string, note: string) {
  const row: AuditRow = { screen, kind, why, phone: fitPhone(), read: null, note };
  mkdirSync('reports/fit', { recursive: true });
  appendFileSync(auditFile(), `${JSON.stringify(row)}\n`);
}
