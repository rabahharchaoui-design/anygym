import { expect, it } from 'vitest';
import { blockLabel } from '../quickShow';

// Q5 known issue: the review list's mark for moves done back to back, in the cards' words.
const at = (groups: (number | undefined)[]) => groups.map((g) => (g === undefined ? {} : { group: g }));

it('a single has no mark, a superset is a Pair, three or more a Circuit', () => {
  const items = at([undefined, 0, 0, 1, 1, 1]);
  expect(items.map((_, i) => blockLabel(items, i))).toEqual([null, 'Pair', 'Pair', 'Circuit', 'Circuit', 'Circuit']);
});

it('numbers them when there is more than one of a kind, in list order', () => {
  const items = at([0, 0, 1, 1, undefined, 2, 2, 2]);
  expect(items.map((_, i) => blockLabel(items, i))).toEqual(['Pair 1', 'Pair 1', 'Pair 2', 'Pair 2', null, 'Circuit', 'Circuit', 'Circuit']);
});

it('a group of one (left after a Remove, before regroup) is a single', () => {
  expect(blockLabel(at([0, undefined]), 0)).toBeNull();
});
