import { defineSlices, slice, sliceIcon } from './slices.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const SPIKE = 20; // percent above normal that counts as a price spike
const MIN_MANDIS = 3; // fewer mandis than this cannot make a spike

const app = { id: null, state: null, sort: 'sold', view: 'price', mandis: {}, trends: {}, maps: {}, index: null, crop: null, map: null, fromCache: false };

const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
};

const rupees = (n) => '₹' + Math.round(n);
const esc = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const tonnes = (n) => `${n.toLocaleString('en-IN', { maximumFractionDigits: n < 10 ? 1 : 0 })} ${n === 1 ? 'tonne' : 'tonnes'}`;
const change = (x) => Math.round((x.price / x.normal - 1) * 100);
const mandis = (s) => `${s.mandis} ${s.mandis === 1 ? 'mandi' : 'mandis'}`;
const day = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function compare(x) {
  if (!x.normal) return 'not enough history yet';
  const gap = Math.round(x.price) - Math.round(x.normal);
  if (gap === 0) return 'same as usual';
  return `${rupees(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than usual`;
}

/* ---------- Light and dark ---------- */

const ICON = {
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/></svg>',
};

function setMode(mode) {
  root.dataset.mode = mode;
  $('mode').innerHTML = mode === 'dark' ? ICON.sun : ICON.moon;
  $('mode').setAttribute('aria-label', mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  paintBrowserBar();
}

function paintBrowserBar() {
  const colour = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]').content = colour;
}

$('mode').addEventListener('click', () => {
  const next = root.dataset.mode === 'dark' ? 'light' : 'dark';
  store.set('mode', next);
  setMode(next);
});

// Follow the phone's setting until the person picks a mode themselves.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!store.get('mode')) setMode(e.matches ? 'dark' : 'light');
});

/* ---------- Map ---------- */

function slices() {
  const states = app.crop.states;
  const most = Math.max(...Object.values(states).map((s) => s.tonnes));
  return Object.entries(states)
    .filter(([code]) => app.map[code])
    .map(([code, s]) => {
      const [, name, x, y] = app.map[code];
      return { code, name, x, y, r: Math.max(3.5, 42 * Math.sqrt(s.tonnes / most)), up: s.normal && (s.compared ?? s.mandis) >= MIN_MANDIS ? change(s) : 0 };
    })
    .sort((a, b) => b.r - a.r);
}

// Put each label on the side of its slice where it covers the fewest other slices.
function placeLabel(slice, text, all, used, width = 366) {
  const w = text.length * 7.6, h = 16, gap = slice.up >= SPIKE ? 12 : 6, { x, y, r } = slice;
  const spots = [
    { a: 'start', x: x + r + gap, y: y + 5, left: x + r + gap },
    { a: 'middle', x, y: y + r + gap + 13, left: x - w / 2 },
    { a: 'middle', x, y: y - r - gap, left: x - w / 2 },
    { a: 'end', x: x + 20, y: y + r + gap + 13, left: x + 20 - w },
    { a: 'end', x: x - r - gap, y: y + 5, left: x - r - gap - w },
  ];
  const score = (s) => {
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

function drawMap() {
  const all = slices(), used = [];
  const land = Object.entries(app.map).map(([code, [d]]) =>
    `<path class="land" data-code="${code}" d="${d}"/>`).join('');
  const discs = all.map((s) => slice(app.id, s.x, s.y, s.r)).join('');
  const spikes = all.filter((s) => s.up >= SPIKE).sort((a, b) => b.up - a.up).slice(0, 3);
  const halos = spikes.map((s) => `<circle class="halo" cx="${s.x}" cy="${s.y}" r="${(s.r + 6).toFixed(1)}"/>`).join('');
  const named = [...new Set([...spikes, all[0]])].filter(Boolean);
  const tags = named.map((s) => {
    const text = s.up >= SPIKE ? `${s.name} +${s.up}%` : s.name;
    const p = placeLabel(s, text, all, used);
    return `<text class="tag" x="${p.x}" y="${p.y}" text-anchor="${p.a}">${text}</text>`;
  }).join('');
  $('map').innerHTML = land + `<g class="slices">${discs}</g>` + halos + tags;
}

// A tap picks the slice under the finger, or else the state that was tapped.
$('map').addEventListener('click', (e) => {
  if (!app.crop) return;
  const svg = $('map');
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const hit = slices()
    .map((s) => ({ code: s.code, away: Math.hypot(s.x - p.x, s.y - p.y) - s.r }))
    .sort((a, b) => a.away - b.away)[0];
  const tapped = e.target.dataset.code;
  const code = hit && hit.away < 4 ? hit.code : tapped;
  if (code) location.hash = code;
});

/* ---------- All India: words and list ---------- */

function drawTotal() {
  $('price').textContent = rupees(app.crop.price);
  $('note').textContent = 'per kg, ' + compare(app.crop);
  $('legend-size').textContent = `Bigger slice, more ${app.crop.name.toLowerCase()} sold`;
}

function drawList() {
  const find = $('find').value.trim().toLowerCase(), states = app.crop.states;
  const rows = Object.entries(app.map)
    .map(([code, [, name]]) => ({ code, name, s: states[code] }))
    .filter((r) => r.name.toLowerCase().includes(find))
    .sort((a, b) => !a.s - !b.s || (b.s?.tonnes || 0) - (a.s?.tonnes || 0) || a.name.localeCompare(b.name));
  $('list').innerHTML = rows.length ? rows.map(({ code, name, s }) => s
    ? `<li><button type="button" data-code="${code}"><span><b>${name}</b><small>${mandis(s)} reported</small></span><span class="num"><b>${rupees(s.price)}</b><small>${compare(s)}</small></span></button></li>`
    : `<li><button type="button" data-code="${code}"><span><b>${name}</b><small>No report this week</small></span></button></li>`).join('')
    : '<li><p>No state matches that name.</p></li>';
}

$('list').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  location.hash = button.dataset.code;
});
$('find').addEventListener('input', drawList);

/* ---------- One state: districts and mandis ---------- */

// The open state lives in the link, as in /#KA, so the phone's back button works.
const stateInLink = () => { const code = location.hash.slice(1); return app.map?.[code] ? code : null; };
let indiaScroll = 0, cameFromIndia = false;

function route() {
  if (!app.crop) return;
  const next = stateInLink();
  if (next === app.state) return;
  if (!app.state) { indiaScroll = scrollY; cameFromIndia = true; }
  app.state = next;
  $('find-mandi').value = '';
  drawState();
  drawTrend();
  scrollTo(0, next ? 0 : indiaScroll);
  if (next) $('state-title').focus({ preventScroll: true });
}

$('back').addEventListener('click', () => {
  if (cameFromIndia) history.back();
  else { history.replaceState(null, '', location.pathname); route(); }
});

async function drawState() {
  const code = app.state, id = app.id;
  $('india').hidden = Boolean(code);
  $('state').hidden = !code;
  document.title = code ? `${app.crop.name} in ${app.map[code][1]}` : 'Mandi prices';
  if (!code) return;

  const s = app.crop.states[code];
  $('state-title').textContent = `${app.crop.name} in ${app.map[code][1]}`;
  $('state-price').textContent = s ? rupees(s.price) : '–';
  $('state-note').textContent = s
    ? `per kg, ${compare(s)}. ${mandis(s)} sold ${tonnes(s.tonnes)} on ${day(s.date)}.`
    : 'No mandi here reported this vegetable in the past week.';
  $('split-tools').hidden = true;
  $('state-map-box').hidden = true;
  $('districts').innerHTML = '';
  $('split-title').textContent = '';
  if (!s) return;

  if (!app.mandis[id]) {
    $('split-title').textContent = 'Loading mandis';
    try {
      app.mandis[id] = (await read(mandiFile(id))).json;
    } catch {
      if (app.state === code && app.id === id) $('split-title').textContent = "Mandi prices couldn't load. Check your internet and try again.";
      return;
    }
    if (app.state !== code || app.id !== id) return;
  }
  drawSplit();

  // The map is an extra: without it, the list still has every price.
  try {
    app.maps[code] ||= (await read(`/maps/${code}.json`)).json;
  } catch { return; }
  if (app.state === code && app.id === id) drawStateMap();
}

function districts() {
  return Object.entries(app.mandis[app.id][app.state] || {}).map(([name, list]) => {
    const rows = list.map(([mandi, price, sold, normal, date]) => ({ mandi, price, sold, normal, date }));
    const sold = rows.reduce((sum, r) => sum + r.sold, 0);
    const price = sold ? rows.reduce((sum, r) => sum + r.price * r.sold, 0) / sold
      : rows.reduce((sum, r) => sum + r.price, 0) / rows.length;
    return { name, rows, sold, price };
  });
}

const SORT = { sold: (a, b) => b.sold - a.sold, low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price };

function drawSplit() {
  const all = districts(), every = all.flatMap((d) => d.rows);
  if (!every.length) { $('split-title').textContent = 'No mandi details yet'; return; }
  const low = every.reduce((a, b) => (b.price < a.price ? b : a)), high = every.reduce((a, b) => (b.price > a.price ? b : a));
  $('split-title').textContent = every.length === 1 ? 'One mandi reported'
    : rupees(low.price) === rupees(high.price) ? `About ${rupees(low.price)} in every mandi`
    : `From ${rupees(low.price)} in ${low.mandi} to ${rupees(high.price)} in ${high.mandi}`;
  $('split-tools').hidden = every.length < 2;
  for (const b of $('sort').children) b.setAttribute('aria-pressed', b.dataset.sort === app.sort);

  const find = $('find-mandi').value.trim().toLowerCase();
  const shown = all.map((d) => d.name.toLowerCase().includes(find) ? d
    : { ...d, rows: d.rows.filter((r) => r.mandi.toLowerCase().includes(find)) }).filter((d) => d.rows.length);
  const top = Math.max(...all.map((d) => d.price));
  const about = (r) => [tonnes(r.sold), r.normal ? compare(r) : '', r.date ? day(r.date) : ''].filter(Boolean).join(', ');

  $('districts').innerHTML = shown.sort(SORT[app.sort]).map((d) => {
    const one = d.rows.length === 1 ? d.rows[0] : null;
    const inside = one
      ? `<small>${one.mandi === d.name ? '' : esc(one.mandi) + ', '}${about(one)}</small>`
      : `<small>${d.rows.length} mandis, ${tonnes(d.sold)}</small><ul>${[...d.rows].sort(SORT[app.sort]).map((r) =>
        `<li><div class="line"><span>${esc(r.mandi)}</span><b>${rupees(r.price)}</b></div><small>${about(r)}</small></li>`).join('')}</ul>`;
    return `<div class="district" data-name="${esc(d.name)}"><div class="line"><h3>${esc(d.name)}</h3><b>${rupees(d.price)}</b></div>
      <div class="bar"><i style="width: ${((d.price / top) * 100).toFixed(1)}%"></i></div>${inside}</div>`;
  }).join('') || '<p>No district or mandi matches that name.</p>';
}

$('sort').addEventListener('click', (e) => {
  if (!e.target.dataset.sort) return;
  app.sort = e.target.dataset.sort;
  drawSplit();
});
$('find-mandi').addEventListener('input', drawSplit);

/* ---------- District map ---------- */

const plain = (name) => name.toLowerCase().replace(/[^a-z]/g, '');

// The feed and the map spell some districts differently, and some new districts have
// no shape yet. Those are added to the district they were carved out of.
function onMap() {
  const map = app.maps[app.state];
  const known = new Map(Object.keys(map.districts).map((name) => [plain(name), name]));
  const found = new Map();
  for (const d of districts()) {
    const name = map.names[plain(d.name)] || known.get(plain(d.name));
    if (!name) continue;
    const [, x, y, room] = map.districts[name];
    const spot = found.get(name) || { name, x, y, room, feed: [], rows: [] };
    spot.feed.push(d.name);
    spot.rows.push(...d.rows);
    found.set(name, spot);
  }
  return [...found.values()].map((s) => {
    const sold = s.rows.reduce((sum, r) => sum + r.sold, 0);
    const cost = s.rows.reduce((sum, r) => sum + r.price * (sold ? r.sold : 1), 0);
    return { ...s, sold, price: cost / (sold || s.rows.length) };
  });
}

function drawStateMap() {
  const map = app.maps[app.state], spots = onMap(), names = Object.keys(map.districts);
  $('state-map-box').hidden = names.length < 2 || !spots.length;
  if ($('state-map-box').hidden) return;
  for (const b of $('view').children) b.setAttribute('aria-pressed', b.dataset.view === app.view);

  const byName = new Map(spots.map((s) => [s.name, s])), byPrice = app.view === 'price';
  const low = Math.min(...spots.map((s) => s.price)), high = Math.max(...spots.map((s) => s.price));
  const shade = (s) => (high - low < 1 ? 2 : Math.min(4, Math.floor(((s.price - low) / (high - low)) * 5)));
  const land = names.map((name) => {
    const s = byName.get(name);
    return `<path class="area${byPrice ? (s ? ` p${shade(s)}` : '') : ' sold'}" data-name="${esc(name)}" d="${map.districts[name][0]}"/>`;
  }).join('');

  let marks;
  if (byPrice) {
    marks = spots.filter((s) => s.room >= 11).map((s) =>
      `<text class="cost p${shade(s)}" x="${s.x}" y="${s.y + 5}" text-anchor="middle">${rupees(s.price)}</text>`).join('');
    $('state-key').innerHTML = (high - low < 1 ? '' : `<span>${rupees(low)}</span><span class="shades" aria-hidden="true">${[0, 1, 2, 3, 4].map((n) => `<i class="p${n}"></i>`).join('')}</span><span>${rupees(high)}</span>`)
      + '<i class="none" aria-hidden="true"></i><span>No report</span>';
  } else {
    const most = Math.max(...spots.map((s) => s.sold)) || 1, used = [];
    const biggest = Math.min(36, 210 / Math.sqrt(spots.length)); // smaller when the map is crowded
    const all = spots.map((s) => ({ ...s, r: Math.max(3, biggest * Math.sqrt(s.sold / most)), up: 0 })).sort((a, b) => b.r - a.r);
    marks = `<g class="slices">${all.map((s) => slice(app.id, s.x, s.y, s.r)).join('')}</g>` + all.slice(0, 3).map((s) => {
      const text = s.feed[0], p = placeLabel(s, text, all, used, map.w);
      return `<text class="tag" x="${p.x}" y="${p.y}" text-anchor="${p.a}">${esc(text)}</text>`;
    }).join('');
    $('state-key').innerHTML = `<span>Bigger slice, more ${app.crop.name.toLowerCase()} sold</span>`;
  }
  const svg = $('state-map');
  svg.setAttribute('viewBox', `0 0 ${map.w} ${map.h}`);
  svg.setAttribute('width', map.w);
  svg.setAttribute('aria-label', `Map of ${app.map[app.state][1]} by district. The same figures are in the list below.`);
  svg.innerHTML = land + marks;
}

$('view').addEventListener('click', (e) => {
  if (!e.target.dataset.view) return;
  app.view = e.target.dataset.view;
  store.set('view', app.view);
  drawStateMap();
});

// Tapping a district goes to it in the list. Small ones are easy to miss, so a near miss counts.
$('state-map').addEventListener('click', (e) => {
  const spots = onMap(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('state-map').getScreenCTM().inverse());
  const near = spots.map((s) => ({ s, away: Math.hypot(s.x - p.x, s.y - p.y) })).sort((a, b) => a.away - b.away)[0];
  const spot = spots.find((s) => s.name === e.target.dataset.name) || (near.away < 18 ? near.s : null);
  if (!spot) return;
  $('find-mandi').value = '';
  drawSplit();
  const hits = [...$('districts').children].filter((el) => spot.feed.includes(el.dataset.name));
  for (const el of hits) el.classList.add('hit');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  hits[0]?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
});

/* ---------- Price calendar ---------- */

const CELL = 25, WEEKS = 13; // a square with its gap, and the fewest weeks to show
const BUBBLE = 104;
let calendar = null; // { prices, start, newest }, where start is a Monday

const plus = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const weekday = (iso) => (new Date(iso).getUTCDay() + 6) % 7; // Monday is 0

async function drawTrend() {
  const { id, state } = app, box = $('trend');
  // One calendar serves both pages: above the list of states, or above the list of mandis.
  $(state ? 'split' : 'states').before(box);
  if (!app.trends[id]) {
    box.hidden = true;
    try {
      const { json } = await read(trendFile(id));
      app.trends[id] = json;
    } catch { return; } // the calendar is an extra, so the page works without it
    if (app.id !== id || app.state !== state) return;
  }
  const { date, india, states } = app.trends[id];
  const line = state ? states[state] : india;
  box.hidden = !line;
  if (!line) return;

  // The line ends on the app's date. Start on a Monday, and add empty days to fill the weeks.
  const shown = Math.max(Math.ceil((line.length + 6 - weekday(date)) / 7), WEEKS) * 7 - 6 + weekday(date);
  const prices = [...Array(shown - line.length).fill(null), ...line], start = plus(date, 1 - shown);
  const known = prices.map((price, i) => ({ price, i })).filter((d) => d.price !== null);
  const low = known.reduce((a, b) => (b.price <= a.price ? b : a)), high = known.reduce((a, b) => (b.price >= a.price ? b : a));
  const flat = high.price - low.price < 1;
  const shade = (p) => (flat ? 2 : Math.min(4, Math.floor(((p - low.price) / (high.price - low.price)) * 5)));
  const newest = known.at(-1).i;
  calendar = { prices, start, newest };

  $('trend-title').textContent = flat ? `About ${rupees(low.price)} since ${day(plus(start, known[0].i))}`
    : `Lowest on ${day(plus(start, low.i))}, highest on ${day(plus(start, high.i))}`;
  const months = [];
  for (let i = 0; i < prices.length; i += 7) {
    const name = new Date(plus(start, i)).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
    if (months.at(-1)?.name !== name) months.push({ name, x: (i / 7) * CELL });
  }
  // A month that only has its last week here has no room for a name.
  if (months[1] && months[1].x < 2 * CELL) months.shift();
  $('days').style.width = `${Math.ceil(prices.length / 7) * CELL - 3}px`;
  $('days').innerHTML = months.map((m) => `<span class="month" aria-hidden="true" style="left: ${m.x}px">${m.name}</span>`).join('')
    + prices.map((price, i) => `<button type="button" tabindex="-1" data-i="${i}" class="${price === null ? 'none' : `p${shade(price)}`}"
      style="left: ${Math.floor(i / 7) * CELL}px; top: ${(i % 7) * CELL}px" aria-label="${day(plus(start, i))}, ${price === null ? 'no price' : rupees(price)}"></button>`).join('')
    + '<div class="bubble" id="bubble" aria-hidden="true"><b></b><span></span></div>';
  $('trend-key').innerHTML = (flat ? '' : `<span>${rupees(low.price)}</span><span class="shades" aria-hidden="true">${[0, 1, 2, 3, 4].map((n) => `<i class="p${n}"></i>`).join('')}</span><span>${rupees(high.price)}</span>`)
    + '<i class="none" aria-hidden="true"></i><span>No price</span>';
  $('weeks').scrollLeft = $('weeks').scrollWidth; // the newest weeks are on the right
  fadeEdge();
  choose(newest);
}

function choose(i) {
  const { prices, start, newest } = calendar, price = prices[i], date = plus(start, i);
  const square = (n) => $('days').querySelector(`[data-i="${n}"]`);
  const before = $('days').querySelector('[aria-pressed=true]');
  if (before) { before.removeAttribute('aria-pressed'); before.tabIndex = -1; }
  square(i).setAttribute('aria-pressed', 'true');
  square(i).tabIndex = 0;

  const text = price === null ? 'No price' : rupees(price), weeks = $('weeks');
  const middle = Math.floor(i / 7) * CELL + 11 - BUBBLE / 2;
  const bubble = $('bubble');
  bubble.style.left = `${Math.max(weeks.scrollLeft, Math.min(middle, weeks.scrollLeft + weeks.clientWidth - 23 - BUBBLE))}px`;
  bubble.style.top = `${(i % 7) * CELL - 52}px`;
  bubble.children[0].textContent = text;
  bubble.children[1].textContent = day(date);

  const gap = price === null ? 0 : Math.round(price) - Math.round(prices[newest]);
  $('chosen-day').textContent = new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  $('chosen-price').textContent = price === null ? 'No price for this day' : `${rupees(price)} per kg ${app.state ? 'in ' + app.map[app.state][1] : 'across India'}`;
  $('chosen-gap').textContent = price === null ? '' : i === newest ? 'The latest price'
    : gap === 0 ? 'Same as the latest price' : `${rupees(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than on ${day(plus(start, newest))}`;
}

// Fade the left edge while there are older weeks to scroll to.
const fadeEdge = () => $('weeks').classList.toggle('more', $('weeks').scrollLeft > 4);
$('weeks').addEventListener('scroll', fadeEdge);

const squareAt = (e) => e.target.closest('button[data-i]');
$('days').addEventListener('click', (e) => { const b = squareAt(e); if (b) choose(+b.dataset.i); });
// pointermove, not pointerover, so a still mouse does nothing when the page redraws under it.
$('days').addEventListener('pointermove', (e) => {
  const b = squareAt(e);
  if (b && e.pointerType === 'mouse' && !b.ariaPressed) choose(+b.dataset.i);
});
$('days').addEventListener('keydown', (e) => {
  const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key], b = squareAt(e);
  if (!step || !b) return;
  e.preventDefault();
  const next = $('days').querySelector(`[data-i="${+b.dataset.i + step}"]`);
  if (next) { next.focus(); choose(+next.dataset.i); }
});

function drawNotice() {
  let text = '';
  if (app.crop && !navigator.onLine) text = `You're offline. These prices are from ${day(app.crop.date)}.`;
  else if (app.crop && app.fromCache) text = `Couldn't update. These prices are from ${day(app.crop.date)}.`;
  else if (app.index?.sample) text = 'Sample prices. Real ones appear once the daily job runs.';
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

/* ---------- Picking a vegetable ---------- */

const info = (id) => app.index.crops.find((c) => c.id === id);
const recent = () => (store.get('recent') || '').split(',').filter((id) => id && info(id));

function drawHeader() {
  $('pick').innerHTML = sliceIcon(app.id) + `<span>${info(app.id).name}</span>`;
  $('pick').setAttribute('aria-label', `${info(app.id).name}. Change vegetable`);
  $('pick').hidden = false;
  const fill = app.index.crops.map((c) => c.id);
  const others = [...new Set([...recent(), ...fill])].filter((id) => id !== app.id).slice(0, 2);
  $('recent').innerHTML = others.map((id) =>
    `<button type="button" data-id="${id}" data-crop="${id}" aria-label="${info(id).name}">${sliceIcon(id)}</button>`).join('');
}

function drawTiles() {
  $('tiles').innerHTML = app.index.crops.map((c) => `
    <button type="button" data-id="${c.id}" data-crop="${c.id}" aria-pressed="${c.id === app.id}">
      ${sliceIcon(c.id)}<b>${c.name}</b><span>${rupees(c.price)} per kg</span>
      ${c.spike ? `<span class="up">+${c.spike.up}% in ${c.spike.code}</span>` : ''}
    </button>`).join('');
}

$('pick').addEventListener('click', () => { drawTiles(); $('picker').showModal(); });
$('picker-close').addEventListener('click', () => $('picker').close());
for (const box of [$('tiles'), $('recent')]) {
  box.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if ($('picker').open) $('picker').close();
    openCrop(button.dataset.id);
  });
}

function draw() {
  root.dataset.crop = app.id;
  paintBrowserBar();
  drawHeader();
  $('headline').textContent = app.crop.headline;
  $('source').innerHTML = `Prices of ${day(app.crop.date)}. Source: <a href="https://agmarknet.gov.in">agmarknet.gov.in</a>`;
  drawMap(); drawTotal(); drawList(); drawNotice(); drawState(); drawTrend();
}

/* ---------- Install and offline ---------- */

let installEvent = null;
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // we show our own button instead
  installEvent = e;
  $('install-text').textContent = 'Keep mandi prices on your home screen. They open even without internet.';
  $('install').hidden = false;
});
$('install-button').addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  $('install').hidden = true;
});
addEventListener('appinstalled', () => { $('install').hidden = true; });
if (iPhone && !installed) {
  // iPhones have no install prompt, so explain the steps.
  $('install-text').textContent = 'To install: tap Share, then Add to Home Screen.';
  $('install-button').hidden = true;
  $('install').hidden = false;
}

addEventListener('offline', drawNotice);
addEventListener('online', load);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');

/* ---------- Start ---------- */

async function read(url) {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  return { json: await reply.json(), saved: reply.headers.get('x-from-cache') === '1' };
}

const cropFile = (id) => `/data/crops/${id}.json`;
const mandiFile = (id) => `/data/mandis/${id}.json`;
const trendFile = (id) => `/data/trends/${id}.json`;
let latest = 0; // ignore a slow reply if another vegetable was picked meanwhile

async function openCrop(id) {
  const mine = ++latest;
  try {
    const { json, saved } = await read(cropFile(id));
    if (mine !== latest) return;
    store.set('recent', [id, ...recent().filter((r) => r !== id)].slice(0, 3).join());
    Object.assign(app, { id, crop: json, fromCache: saved });
    draw();
  } catch {
    if (mine === latest) fail();
  }
}

function fail() {
  $('notice').textContent = "Prices couldn't load. Check your internet and try again.";
  $('notice').hidden = false;
  if (!app.crop) $('headline').textContent = 'No prices yet';
}

async function load() {
  try {
    const [map, index] = await Promise.all([app.map || read('/map.json').then((r) => r.json), read('/data/index.json')]);
    app.map = map;
    app.index = index.json;
    app.mandis = {};
    app.trends = {};
    app.state = stateInLink();
    // Open on the vegetable with the biggest price spike today.
    await openCrop(app.id || app.index.open);
    // Quietly save today's other vegetables, so all of them work offline.
    if (navigator.onLine) for (const { id } of app.index.crops) {
      if (id !== app.id) fetch(cropFile(id)).catch(() => {});
      fetch(mandiFile(id)).catch(() => {});
      if (!app.trends[id]) fetch(trendFile(id)).catch(() => {});
    }
  } catch {
    fail();
  }
}

addEventListener('hashchange', route);
defineSlices($('shapes'));
setMode(root.dataset.mode);
if (store.get('view') === 'sold') app.view = 'sold';
load();
