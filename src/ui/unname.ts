/** A copy drawn only to fade away (ui/collapse, ui/Reveal) is no part of the page's data: it keeps no test id and no id. */
export function unname(copy: HTMLElement): void {
  for (const n of [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('[data-testid],[id]'))]) {
    n.removeAttribute('data-testid');
    n.removeAttribute('id');
  }
}
