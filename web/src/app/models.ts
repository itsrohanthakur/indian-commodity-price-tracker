// The shapes of the JSON files the daily job writes.

export interface Prices {
  price: number;
  normal: number | null;
}

export interface StatePrices extends Prices {
  tonnes: number;
  mandis: number;
  compared?: number;
  date: string;
}

export interface Crop extends Prices {
  id: string;
  name: string;
  date: string;
  headline: string;
  states: Record<string, StatePrices>;
}

export interface CropInfo extends Prices {
  id: string;
  name: string;
  spike?: { code: string; up: number };
}

export interface Index {
  date: string;
  open: string;
  sample?: boolean;
  crops: CropInfo[];
}

/** map.json: {code: [outline, name, x, y]} */
export type IndiaShapes = Record<string, [string, string, number, number]>;

/** mandis/*.json: {code: {district: [[mandi, price, tonnes, usual, date], ...]}} */
export type Mandis = Record<string, Record<string, [string, number, number, number | null, string | null][]>>;

export interface StateShapes {
  w: number;
  h: number;
  districts: Record<string, [string, number, number, number]>; // outline, x, y, room
  names: Record<string, string>; // the feed's spelling to the map's
}

export interface Trend {
  date: string;
  india: (number | null)[] | null;
  states: Record<string, (number | null)[]>;
}
