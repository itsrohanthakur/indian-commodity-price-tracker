import type { Mandis, StateShapes } from './models';

export interface Mandi { mandi: string; price: number; sold: number; normal: number | null; date: string | null; }
export interface District { name: string; rows: Mandi[]; sold: number; price: number; }
export interface Area { name: string; x: number; y: number; room: number; feed: string[]; rows: Mandi[]; sold: number; price: number; }
export type Sort = 'sold' | 'low' | 'high';

type Priced = { price: number; sold: number };

export const SORT: Record<Sort, (a: Priced, b: Priced) => number> = {
  sold: (a, b) => b.sold - a.sold,
  low: (a, b) => a.price - b.price,
  high: (a, b) => b.price - a.price,
};

export function districtsOf(mandis: Mandis, state: string): District[] {
  return Object.entries(mandis[state] || {}).map(([name, list]) => {
    const rows = list.map(([mandi, price, sold, normal, date]) => ({ mandi, price, sold, normal, date }));
    const sold = rows.reduce((sum, r) => sum + r.sold, 0);
    const price = sold ? rows.reduce((sum, r) => sum + r.price * r.sold, 0) / sold
      : rows.reduce((sum, r) => sum + r.price, 0) / rows.length;
    return { name, rows, sold, price };
  });
}

const plain = (name: string) => name.toLowerCase().replace(/[^a-z]/g, '');

// The feed and the map spell some districts differently, and some new districts have
// no shape yet. Those are added to the district they were carved out of.
export function areasOf(map: StateShapes, districts: District[]): Area[] {
  const known = new Map(Object.keys(map.districts).map((name) => [plain(name), name]));
  const found = new Map<string, Omit<Area, 'sold' | 'price'>>();
  for (const d of districts) {
    const name = map.names[plain(d.name)] || known.get(plain(d.name));
    if (!name) continue;
    const [, x, y, room] = map.districts[name];
    const area = found.get(name) || { name, x, y, room, feed: [], rows: [] };
    area.feed.push(d.name);
    area.rows.push(...d.rows);
    found.set(name, area);
  }
  return [...found.values()].map((a) => {
    const sold = a.rows.reduce((sum, r) => sum + r.sold, 0);
    const cost = a.rows.reduce((sum, r) => sum + r.price * (sold ? r.sold : 1), 0);
    return { ...a, sold, price: cost / (sold || a.rows.length) };
  });
}
