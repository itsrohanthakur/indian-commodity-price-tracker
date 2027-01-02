// Draws each vegetable as a sliced cross-section, one unit in radius.
// Colours come from CSS: --a skin, --b flesh, --c detail, --d light, --e seeds.

const round = (n: number) => +n.toFixed(3);
const at = (r: number, turn: number) => [round(r * Math.sin(turn * 2 * Math.PI)), round(-r * Math.cos(turn * 2 * Math.PI))];
const disc = (r: number, fill: string, x = 0, y = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--${fill})"/>`;
const oval = (rx: number, ry: number, fill: string, x: number, y: number, turn = 0) =>
  `<ellipse rx="${rx}" ry="${ry}" fill="var(--${fill})" transform="translate(${x} ${y}) rotate(${round(turn * 360)})"/>`;
const around = (n: number, draw: (turn: number, i: number) => string, start = 0) => Array.from({ length: n }, (_, i) => draw(start + i / n, i)).join('');

// A wavy outline: n bumps, each "depth" deep.
function lobes(n: number, r: number, depth: number, fill: string, start = 0) {
  const points = Array.from({ length: 96 }, (_, i) => {
    const t = i / 96;
    return at(r - depth + depth * Math.cos((t - start) * n * 2 * Math.PI), t).join(' ');
  });
  return `<path d="M${points.join('L')}Z" fill="var(--${fill})"/>`;
}

const ray = (from: number, to: number, turn: number, fill: string, width: number) => {
  const [x1, y1] = at(from, turn), [x2, y2] = at(to, turn);
  return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="var(--${fill})" stroke-width="${width}" stroke-linecap="round"/>`;
};

const DRAW: Record<string, () => string> = {
  onion: () => disc(1, 'a') + disc(.88, 'd') + disc(.7, 'c') + disc(.56, 'd') + disc(.38, 'c') + disc(.22, 'd'),

  tomato: () => disc(1, 'a') + disc(.9, 'b') + around(5, (t) => {
    const [x, y] = at(.5, t);
    return oval(.2, .27, 'c', x, y, t) + [-.07, .07].map((d) => {
      const [sx, sy] = at(.5, t + d * .9);
      return oval(.045, .075, 'e', sx, sy, t);
    }).join('');
  }) + disc(.14, 'd'),

  potato: () => lobes(3, 1, .05, 'a', .1) + lobes(3, .9, .05, 'b', .1) + lobes(3, .62, .04, 'd', .1)
    + oval(.07, .04, 'c', -.5, -.38, .1) + oval(.06, .035, 'c', .52, .3, .2) + oval(.05, .03, 'c', -.18, .66, 0),

  chilli: () => disc(1, 'a') + disc(.86, 'b') + disc(.68, 'c') + around(3, (t) => ray(0, .72, t, 'b', .14)) + disc(.24, 'd')
    + around(9, (t) => { const [x, y] = at(.43, t + .055); return disc(.085, 'e', x, y); }),

  brinjal: () => disc(1, 'a') + disc(.88, 'b') + disc(.66, 'd')
    + around(11, (t) => { const [x, y] = at(.52, t); return oval(.04, .085, 'e', x, y, t); })
    + around(6, (t) => { const [x, y] = at(.27, t + .05); return oval(.035, .075, 'e', x, y, t); }),

  bhindi: () => lobes(5, 1, .11, 'a') + lobes(5, .86, .11, 'b') + around(5, (t) => {
    const [x, y] = at(.44, t);
    return oval(.15, .22, 'c', x, y, t) + disc(.1, 'e', x, y);
  }) + disc(.1, 'd'),

  cabbage: () => lobes(9, 1, .05, 'a') + lobes(8, .86, .06, 'd', .03) + lobes(7, .74, .06, 'b', .08) + lobes(6, .6, .06, 'd', .02)
    + lobes(5, .47, .06, 'b', .1) + lobes(5, .34, .05, 'd', .05) + around(5, (t) => ray(0, .24, t, 'c', .07)),

  cauliflower: () => around(9, (t) => { const [x, y] = at(.72, t); return disc(.28, 'a', x, y); })
    + around(9, (t) => { const [x, y] = at(.68, t); return disc(.25, 'b', x, y); }) + disc(.62, 'b')
    + around(6, (t) => { const [x, y] = at(.42, t + .04); return disc(.17, 'd', x, y); })
    + around(6, (t) => ray(0, .36, t + .04, 'c', .08)) + disc(.15, 'c'),

  carrot: () => disc(1, 'a') + disc(.88, 'b') + around(14, (t) => ray(.5, .78, t, 'c', .045)) + lobes(7, .48, .07, 'c') + lobes(7, .36, .06, 'd'),

  // A bean pod opened lengthwise, as a round slice of one looks like nothing in particular.
  beans: () => '<g transform="rotate(-38)">'
    + [['a', 1, .44], ['b', .9, .34], ['d', .8, .25]].map(([fill, w, h]: any) =>
      `<path d="M${-w} ${-h * .2}Q${-w * .72} ${-h} 0 ${-h}T${w} ${-h * .2}Q${w * .72} ${h} 0 ${h}T${-w} ${-h * .2}Z" fill="var(--${fill})"/>`).join('')
    + [-.5, -.17, .17, .5].map((x) => oval(.145, .18, 'e', x, 0) + oval(.05, .07, 'b', x - .04, -.05)).join('') + '</g>',

  capsicum: () => lobes(4, 1, .1, 'a', .125) + lobes(4, .87, .1, 'b', .125) + lobes(4, .73, .1, 'c', .125)
    + around(4, (t) => ray(0, .68, t, 'b', .12)) + disc(.25, 'd')
    + around(8, (t) => { const [x, y] = at(.2, t + .06); return disc(.06, 'e', x, y); }),

  garlic: () => lobes(8, 1, .07, 'a') + around(8, (t) => {
    const [x, y] = at(.58, t);
    return oval(.2, .31, 'c', x, y, t) + oval(.16, .27, 'd', x, y, t);
  }) + disc(.17, 'b'),
};

/** The shared shapes. Small slices get a plain version, as fine detail turns to mush. */
export const sliceDefs = () => '<defs>' + Object.entries(DRAW).map(([id, draw]) =>
  `<g id="slice-${id}">${draw()}</g>`).join('') + `<g id="slice-small">${disc(1, 'a') + disc(.72, 'd')}</g></defs>`;

export const sliceRef = (id: string, r: number) => `#slice-${r < 8 ? 'small' : id}`;
