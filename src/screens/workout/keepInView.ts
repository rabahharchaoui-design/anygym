// The exercise view's own scroll (SPEC 13.5, PLAN 2.2b, 3.5g, 3.5w, M17): the current row stays in
// sight between the pinned name and the bars at the foot, and no line is left cut at the name's edge.
// Moved out of SetTable as it was (code organization, file size).

/**
 * Keeps the current row (and its open stepper) in view. Since PLAN 2.2b the exercise view scrolls
 * as a whole (the table no longer has its own scroll), so the view is scrolled, only as far as
 * needed: below the hero's pinned foot and the column header, above the rest bar. Nothing moves
 * when the row is already in view (the usual case: the table fits the first screen). PLAN 3.5w: the
 * bars are read where they will rest (their layout box, not where their entrance has them now), so
 * the one scroll a row needs starts with the check, never half a second later under the thumb.
 */
function restingTop(el: HTMLElement): number {
  const parent = el.offsetParent as HTMLElement | null;
  if (!parent) return el.getBoundingClientRect().top;
  return parent.getBoundingClientRect().top + parent.clientTop + el.offsetTop;
}

/**
 * PLAN M17: when the view scrolls under the pinned name, a line of text is never left cut in half at
 * the name's lower edge: the scroll goes on until that line is wholly under the name (as long as the
 * current row stays clear below it). Returns the extra scroll.
 */
function cleanEdge(scroller: HTMLElement, pinned: HTMLElement | null, row: DOMRect, delta: number, bottom: number): number {
  if (!pinned || scroller.scrollTop + delta <= 0) return 0;
  // Where the name's lower edge will be once pinned: flush at the top of the view.
  const edge = scroller.getBoundingClientRect().top + pinned.offsetHeight;
  let extra = 0;
  let back = 0;
  for (const el of Array.from(scroller.querySelectorAll<HTMLElement>('*'))) {
    if (el.children.length || pinned.contains(el) || el.closest('[data-log-dock]')) continue;
    if (!(el.textContent ?? '').trim() && !el.closest('[data-testid="hero-bar"]')) continue;
    const r = el.getBoundingClientRect();
    if (r.height === 0) continue;
    const top = r.top - delta;
    const end = r.bottom - delta;
    if (top < edge && end > edge) {
      extra = Math.max(extra, end - edge);
      back = Math.max(back, edge - top);
    }
  }
  // Hide the cut line wholly under the name, or else show it wholly below it; never at the cost of
  // the current row (below the name and above the bars at the foot).
  if (row.top - delta - extra >= edge + 4) return Math.ceil(extra);
  if (row.bottom - delta + back <= bottom) return -Math.ceil(back);
  return 0;
}

/** The bottom of the room for the current row: above the rest bar, the pair bar and the pinned Log set. */
function footTop(scroller: HTMLElement): number {
  const covers = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="rest-timer"], [data-testid="group-next"], [data-log-dock]'))
    .filter((el) => el.offsetHeight > 0)
    .map((el) => el.getBoundingClientRect().top);
  return Math.min(scroller.getBoundingClientRect().bottom, ...covers) - 4;
}

/**
 * PLAN M17: once the view has stopped scrolling (by hand, or a scroll from elsewhere), a line left cut
 * in half at the pinned name's lower edge is tucked under it or shown whole, the way the view's own
 * scroll lands.
 */
export function settleEdge(wrap: HTMLElement | null) {
  const scroller = wrap?.closest<HTMLElement>('main');
  const pinned = scroller?.querySelector<HTMLElement>('[data-pin]') ?? null;
  const row = wrap?.querySelector<HTMLElement>('[data-current-group]');
  if (!scroller || !pinned || !row || scroller.scrollTop <= 0) return;
  // Not after the view's own scroll (it lands clean already; 3.5w B3: the next ✓ never moves later).
  if (performance.now() - Number(scroller.dataset.ownScroll ?? 0) < 600) return;
  const shift = cleanEdge(scroller, pinned, row.getBoundingClientRect(), 0, footTop(scroller));
  const max = loggerMaxTop(scroller);
  const next = shift > 0 && scroller.scrollTop <= max ? Math.min(scroller.scrollTop + shift, max) : scroller.scrollTop + shift;
  if (Math.abs(next - scroller.scrollTop) >= 1) scroller.scrollTo({ top: next, behavior: 'auto' });
}

/**
 * PLAN HT1: the furthest the view's own scroll may go: the end of the logger (the sets and what is
 * under them), as if the How to section below Log set were not there. The section only adds room for
 * a scroll by hand; the current row is placed exactly as it was without it.
 */
export function loggerMaxTop(scroller: HTMLElement): number {
  const gap = scroller.querySelector<HTMLElement>('[data-howto-gap]');
  const anchor = scroller.querySelector<HTMLElement>('[data-howto-anchor]');
  if (!gap || !anchor) return scroller.scrollHeight - scroller.clientHeight;
  // Measured as the page would be without the section, in one synchronous measure (nothing is drawn
  // in between): the gap takes no room and the section hanging below the anchor stops counting. Never
  // display none, which would restart the demo's loop. The two empty blocks still add the page's gap
  // between blocks twice, taken off again.
  const top = scroller.scrollTop;
  gap.style.flexGrow = '0';
  anchor.style.overflow = 'hidden';
  const sh = scroller.scrollHeight;
  gap.style.flexGrow = '';
  anchor.style.overflow = '';
  if (scroller.scrollTop !== top) scroller.scrollTop = top;
  const blockGap = parseFloat(getComputedStyle(scroller).rowGap) || 0;
  return Math.max(0, sh - scroller.clientHeight - 2 * blockGap);
}

export function keepInView(wrap: HTMLElement | null, restComing = false, tries = 0) {
  if (!wrap) return;
  // PLAN M17c: never while a sheet is open (the app behind is scaled back, the card stack) or while
  // the view is scaled or moving in (a screen change): every box measured is off by the transform
  // then, and the view scrolled although everything fit. It looks again once that has settled.
  const main = wrap.closest<HTMLElement>('main');
  const moving = !!document.documentElement.dataset.sheets || (!!main && Math.abs(main.getBoundingClientRect().height - main.offsetHeight) > 1);
  if (moving) {
    if (tries < 20) window.setTimeout(() => keepInView(wrap, restComing, tries + 1), 150);
    return;
  }
  const target = wrap.querySelector<HTMLElement>('[data-current-group]');
  const scroller = wrap.closest<HTMLElement>('main');
  if (!target || !scroller) return;
  // PLAN M17: the column header is an empty band that scrolls with the rows; the exercise name stays
  // pinned at the top once the view scrolls ([data-pin]), so a row must stay below it.
  const head = 0;
  const hero = scroller.querySelector<HTMLElement>('[data-pin]');
  const pin = hero ? hero.offsetHeight : 0;
  const s = scroller.getBoundingClientRect();
  // PLAN 3.5g: above every bar that floats over the page (the rest bar, the Next in the pair bar).
  const covers = Array.from(document.querySelectorAll<HTMLElement>('[data-testid="rest-timer"], [data-testid="group-next"], [data-log-dock]'))
    .filter((el) => el.offsetHeight > 0)
    // The pinned Log set (sticky) is where it is drawn; the floating bars where they will rest.
    .map((el) => (el.hasAttribute('data-log-dock') ? el.getBoundingClientRect().top : restingTop(el)));
  // PLAN M17: a set was just logged, so the rest bar is coming (it lifts the pinned Log set by its own
  // height): the row is placed clear of both now, in this frame, so nothing moves when the bar arrives.
  // Only while the screen is not resting yet: once it is, the pinned Log set has already been lifted
  // (--dock-lift) and its box says so; counting the bar again scrolled a page that fit (M17e).
  const resting = !!scroller.closest('[data-resting]') || !!document.querySelector('[data-testid="rest-timer"]');
  const restRoom = restComing && !resting ? parseFloat(getComputedStyle(scroller).getPropertyValue('--rest-height')) || 0 : 0;
  const bottom = Math.min(s.bottom, ...covers) - restRoom - 4;
  const top = s.top + (hero && scroller.scrollTop > 0 ? pin : 0) + head + 4;
  const t = target.getBoundingClientRect();
  let delta = 0;
  if (t.bottom > bottom) delta = t.bottom - bottom;
  // Scrolled down, the hero folds to its foot: the row must stay below it.
  if (delta > 0 && hero) delta = Math.min(delta, t.top - (s.top + pin + head + 4));
  else if (t.top < top) delta = t.top - top;
  if (Math.abs(delta) < 1) return;
  // PLAN M17e: a scroll that starts the page moving goes on until the name pins at the top: never a
  // top line left half under the header above a name that has not pinned yet (as long as the current
  // row stays wholly below the pinned name).
  if (hero && delta > 0) {
    const stick = hero.getBoundingClientRect().top - s.top + scroller.scrollTop;
    const after = scroller.scrollTop + delta;
    if (after > 0 && after < stick && t.top - (stick - scroller.scrollTop) >= s.top + pin + 4) delta = stick - scroller.scrollTop;
  }
  // Only when the view moves anyway (a later call never moves the next ✓ again, 3.5w B3).
  delta += cleanEdge(scroller, hero, t, delta, bottom);
  // PLAN M17: at once, in the frame the new row shows (3.5w B3: the next ✓ never moves under the
  // thumb after that). The giant weight above the lines makes this scroll common on short phones.
  // PLAN HT1: never further down than the logger's own end (the How to section adds no room here).
  const max = loggerMaxTop(scroller);
  let next = scroller.scrollTop + delta;
  if (delta > 0 && scroller.scrollTop <= max) next = Math.min(next, max);
  if (Math.abs(next - scroller.scrollTop) < 1) return;
  scroller.dataset.ownScroll = String(performance.now());
  scroller.scrollTo({ top: next, behavior: 'auto' });
}
