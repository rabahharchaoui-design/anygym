import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// R10 (5): with Reduce Motion on, the picker's tick fades in place; it never springs (scale).
const css = readFileSync(join(__dirname, '../Picker.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function reduceBlocks(): string {
  const parts: string[] = [];
  const re = /@media \(prefers-reduced-motion: reduce\) \{/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < css.length && depth > 0) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      i++;
    }
    parts.push(css.slice(m.index, i));
  }
  return parts.join('\n');
}

describe('Picker tick with Reduce Motion (R10 5)', () => {
  it('the tick still springs by default (the rule we turn off exists)', () => {
    expect(css).toMatch(/\.tick svg \{[^}]*transform: scale\(0\.6\)/);
  });
  it('Reduce Motion: no scale, only an opacity change', () => {
    const block = reduceBlocks();
    const rule = block.match(/\.tick svg \{([^}]*)\}/);
    expect(rule, 'a .tick svg rule inside prefers-reduced-motion').not.toBeNull();
    expect(rule![1]).toMatch(/transform: none/);
    expect(rule![1]).toMatch(/transition: opacity/);
    expect(rule![1]).not.toMatch(/spring/);
    expect(block).toMatch(/\.tick\[data-on\] svg \{[^}]*transform: none/);
  });
});
