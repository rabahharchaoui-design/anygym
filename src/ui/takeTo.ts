// "Type the dumbbells it has" must never point at something out of view (first-time user review, Dec
// 26): the field a grey button waits for comes to the middle of the screen and takes the typing.
import { prefersReducedMotion } from './motion';

/** Call it from the tap itself: a phone opens its keyboard only then. */
export function takeTo(el: HTMLElement | null | undefined): void {
  if (!el) return;
  el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  el.focus({ preventScroll: true });
}

/** The first dumbbell field still empty (else the first one) inside `root`. */
export function takeToRack(root: HTMLElement | null): void {
  const fields = Array.from(root?.querySelectorAll<HTMLInputElement>('[data-testid="dumbbell-range"] input') ?? []);
  takeTo(fields.find((f) => f.value.trim() === '') ?? fields[0]);
}

/** Where a gym's equipment is edited (Settings → Gyms → the gym → Equipment). */
export const equipmentPath = (gymId: string) => `/settings/gyms/${encodeURIComponent(gymId)}/equipment`;

/** Handed to the equipment screen by a screen that sent the person there: where Back goes, and that the rack is what is missing. */
export type CameFrom = { back?: string; backLabel?: string; rack?: true };
