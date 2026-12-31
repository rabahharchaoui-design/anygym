import { describe, expect, it } from 'vitest';
import { placeBack, putBackInPlace, rememberPlaces } from '../exercisePlace';

const permutations = (l: string[]): string[][] => (l.length < 2 ? [l] : l.flatMap((x) => permutations(l.filter((y) => y !== x)).map((p) => [x, ...p])));
let n = 0;
/** Removes in this order; what is left. */
function removed(all: string[], out: string[]) {
  const id = `w${n++}`;
  let list = all;
  for (const x of out) {
    rememberPlaces(id, list);
    list = list.filter((y) => y !== x);
  }
  return { id, list };
}

describe('the place of a removed exercise', () => {
  it('removed in any order and put back in any order, some or all: always the order it was', () => {
    const all = ['a', 'b', 'c', 'd'];
    for (const out of permutations(all)) {
      for (const back of permutations(all)) {
        const w = removed(all, out);
        let list = w.list;
        back.forEach((x, i) => {
          list = putBackInPlace(w.id, list, x, 0);
          expect(list, `${out} then ${back}`).toEqual(all.filter((y) => back.slice(0, i + 1).includes(y)));
        });
      }
    }
  });

  it('one added meanwhile stays last, and an order changed before a later removal is kept', () => {
    const w = removed(['a', 'b', 'c'], ['b']);
    expect(putBackInPlace(w.id, ['a', 'c', 'new'], 'b', 0)).toEqual(['a', 'b', 'c', 'new']);
    rememberPlaces(w.id, ['c', 'a']);
    expect(putBackInPlace(w.id, putBackInPlace(w.id, ['c'], 'a', 0), 'b', 0)).toEqual(['c', 'a', 'b']);
  });

  it('not removed in this app run: where the caller says', () => {
    expect(putBackInPlace('unknown', ['a', 'c'], 'b', 1)).toEqual(['a', 'b', 'c']);
    expect(putBackInPlace('unknown', ['a', 'c'], 'b', Infinity)).toEqual(['a', 'c', 'b']);
    expect(placeBack(['b', 'c'], 'a', ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
  });
});
