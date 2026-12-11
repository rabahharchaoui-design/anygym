import type { Locator } from '@playwright/test';

/**
 * A point inside a drawn muscle's fill, as a click position. A thin crescent (the front triceps, a
 * hamstring sliver on the smaller M19d map) does not cover the middle of its own box, so a plain click
 * there lands on the body around it (gate s2: WebKit on SE and Pro Max; nothing covers the muscle).
 */
export const insideMuscle = (l: Locator) =>
  l.evaluate((el) => {
    const p = el as SVGGeometryElement;
    const b = p.getBBox();
    const m = p.getScreenCTM()!;
    const r = p.getBoundingClientRect();
    for (let fy = 0.5, i = 0; i < 40; i++, fy = 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.025) {
      for (let fx = 0.02; fx <= 0.98; fx += 0.02) {
        const pt = new DOMPoint(b.x + b.width * fx, b.y + b.height * fy);
        if (!p.isPointInFill(pt)) continue;
        const sc = pt.matrixTransform(m);
        // Well inside: the point and 2 px around it all land on the muscle (no rounding misses).
        const around = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]];
        if (around.every(([dx, dy]) => document.elementFromPoint(sc.x + dx!, sc.y + dy!) === el)) return { x: sc.x - r.left, y: sc.y - r.top };
      }
    }
    return { x: r.width / 2, y: r.height / 2 };
  });
