// Where a removed exercise belongs in its workout (Undo of a removal, SPEC 13.1). Kept as the order the
// exercises had among each other, never as a position: a position is only right while the list is as it was at
// that removal, so several removals undone together, or one put back late (a full phone), came back in the wrong order.

/** Per workout: its exercises in order, the removed ones still in their places. Lost with the app: then the end, as before. */
const orders = new Map<string, readonly string[]>();

/** `id` right after the nearest exercise before it in `order` that is in the list; none is: first. */
export function placeBack(list: readonly string[], id: string, order: readonly string[]): string[] {
  const rest = list.filter((x) => x !== id);
  const before = order.slice(0, order.indexOf(id)).findLast((x) => rest.includes(x));
  rest.splice(before === undefined ? 0 : rest.indexOf(before) + 1, 0, id);
  return rest;
}

/** An exercise is about to leave `list`: the list's order now, with the ones removed earlier in their places. */
export function rememberPlaces(sessionId: string, list: readonly string[]): void {
  const old = orders.get(sessionId) ?? [];
  orders.set(sessionId, old.filter((x) => !list.includes(x)).reduce<readonly string[]>((l, x) => placeBack(l, x, old), list));
}

/** The list with this exercise in its place again; `at`: where, when this app run did not remove it. */
export function putBackInPlace(sessionId: string, list: readonly string[], id: string, at: number): string[] {
  const order = orders.get(sessionId);
  if (order?.includes(id)) return placeBack(list, id, order);
  const rest = list.filter((x) => x !== id);
  rest.splice(Math.max(0, Math.min(at, rest.length)), 0, id);
  return rest;
}
