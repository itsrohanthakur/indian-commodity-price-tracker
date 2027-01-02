import { day, rupees } from './format';

export const CELL = 25; // a square with its gap
const WEEKS = 13; // the fewest weeks to show

export const plus = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const weekday = (iso: string) => (new Date(iso).getUTCDay() + 6) % 7; // Monday is 0

/** Lays out one line of daily prices, oldest first and ending on the given date. */
export function calendarOf(line: (number | null)[], date: string) {
  // Start on a Monday, and add empty days to fill the weeks.
  const shown = Math.max(Math.ceil((line.length + 6 - weekday(date)) / 7), WEEKS) * 7 - 6 + weekday(date);
  const prices: (number | null)[] = [...Array(shown - line.length).fill(null), ...line];
  const start = plus(date, 1 - shown);
  const known = prices.map((price, i) => ({ price: price!, i })).filter((d) => prices[d.i] !== null);
  const low = known.reduce((a, b) => (b.price <= a.price ? b : a)), high = known.reduce((a, b) => (b.price >= a.price ? b : a));
  const flat = high.price - low.price < 1;
  const shade = (p: number) => (flat ? 2 : Math.min(4, Math.floor(((p - low.price) / (high.price - low.price)) * 5)));

  const months: { name: string; x: number }[] = [];
  for (let i = 0; i < prices.length; i += 7) {
    const name = new Date(plus(start, i)).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
    if (months.at(-1)?.name !== name) months.push({ name, x: (i / 7) * CELL });
  }
  // A month that only has its last week here has no room for a name.
  if (months[1] && months[1].x < 2 * CELL) months.shift();

  return {
    prices, start, months, flat,
    low: rupees(low.price), high: rupees(high.price),
    newest: known.at(-1)!.i,
    title: flat ? `About ${rupees(low.price)} since ${day(plus(start, known[0].i))}`
      : `Lowest on ${day(plus(start, low.i))}, highest on ${day(plus(start, high.i))}`,
    width: Math.ceil(prices.length / 7) * CELL - 3,
    squares: prices.map((price, i) => ({
      i,
      shade: price === null ? 'none' : `p${shade(price)}`,
      left: Math.floor(i / 7) * CELL,
      top: (i % 7) * CELL,
      label: `${day(plus(start, i))}, ${price === null ? 'no price' : rupees(price)}`,
    })),
  };
}
