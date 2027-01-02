import { SPIKE } from './format';

export interface Disc { x: number; y: number; r: number; up: number; }
interface Box { l: number; r: number; t: number; b: number; }
export interface Spot { a: 'start' | 'middle' | 'end'; x: number; y: number; }

/** Put a label on the side of its slice where it covers the fewest other slices. */
export function placeLabel(slice: Disc, text: string, all: Disc[], used: Box[], width = 366): Spot {
  const w = text.length * 7.6, h = 16, gap = slice.up >= SPIKE ? 12 : 6, { x, y, r } = slice;
  const spots: (Spot & { left: number })[] = [
    { a: 'start', x: x + r + gap, y: y + 5, left: x + r + gap },
    { a: 'middle', x, y: y + r + gap + 13, left: x - w / 2 },
    { a: 'middle', x, y: y - r - gap, left: x - w / 2 },
    { a: 'end', x: x + 20, y: y + r + gap + 13, left: x + 20 - w },
    { a: 'end', x: x - r - gap, y: y + 5, left: x - r - gap - w },
  ];
  const score = (s: Spot & { left: number }) => {
    const box = { l: s.left, r: s.left + w, t: s.y - h, b: s.y + 3 };
    let bad = box.l < 0 || box.r > width ? 1000 : 0;
    for (const o of all) {
      if (o === slice) continue;
      const dx = Math.max(box.l - o.x, 0, o.x - box.r), dy = Math.max(box.t - o.y, 0, o.y - box.b);
      bad += Math.max(0, o.r - Math.hypot(dx, dy));
    }
    for (const u of used) if (box.l < u.r && box.r > u.l && box.t < u.b && box.b > u.t) bad += 200;
    return { ...s, box, bad };
  };
  const best = spots.map(score).reduce((p, q) => (q.bad < p.bad ? q : p));
  used.push(best.box);
  return best;
}

/** The point of a tap, in the drawing's own units. */
export const pointIn = (svg: Element, e: MouseEvent) =>
  new DOMPoint(e.clientX, e.clientY).matrixTransform((svg as SVGSVGElement).getScreenCTM()!.inverse());
