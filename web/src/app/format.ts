import type { Prices } from './models';

export const SPIKE = 20; // percent above normal that counts as a price spike
export const MIN_MANDIS = 3; // fewer mandis than this cannot make a spike

export const rupees = (n: number) => '₹' + Math.round(n);

export const tonnes = (n: number) =>
  `${n.toLocaleString('en-IN', { maximumFractionDigits: n < 10 ? 1 : 0 })} ${n === 1 ? 'tonne' : 'tonnes'}`;

export const mandiCount = (n: number) => `${n} ${n === 1 ? 'mandi' : 'mandis'}`;

export const day = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const change = (x: Prices) => Math.round((x.price / x.normal! - 1) * 100);

export function compare(x: Prices): string {
  if (!x.normal) return 'not enough history yet';
  const gap = Math.round(x.price) - Math.round(x.normal);
  if (gap === 0) return 'same as usual';
  return `${rupees(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than usual`;
}
