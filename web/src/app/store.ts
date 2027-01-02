import { Injectable, computed, signal } from '@angular/core';
import type { Crop, IndiaShapes, Index, Mandis, StateShapes, Trend } from './models';

/** localStorage can be blocked, as in private mode. The app then just forgets. */
export const saved = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
};

async function read<T>(url: string): Promise<{ json: T; fromCache: boolean }> {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  // sw.js marks replies it serves from the phone's saved copy.
  return { json: await reply.json(), fromCache: reply.headers.get('x-from-cache') === '1' };
}

const cropFile = (id: string) => `/data/crops/${id}.json`;
const mandiFile = (id: string) => `/data/mandis/${id}.json`;
const trendFile = (id: string) => `/data/trends/${id}.json`;

/** Everything the screens share: the loaded prices, and which vegetable and state are open. */
@Injectable({ providedIn: 'root' })
export class Store {
  readonly index = signal<Index | null>(null);
  readonly map = signal<IndiaShapes | null>(null);
  readonly crop = signal<Crop | null>(null);
  readonly state = signal<string | null>(null);
  readonly online = signal(navigator.onLine);
  private readonly fromCache = signal(false);
  private readonly failed = signal(false);

  private readonly mandiFiles = signal<Record<string, Mandis>>({});
  private readonly trendFiles = signal<Record<string, Trend>>({});
  private readonly stateMaps = signal<Record<string, StateShapes>>({});
  readonly mandisFailed = signal(false);

  readonly id = computed(() => this.crop()?.id ?? null);
  readonly stateName = computed(() => this.map()?.[this.state() ?? '']?.[1] ?? '');
  readonly mandis = computed(() => this.mandiFiles()[this.id() ?? ''] ?? null);
  readonly trend = computed(() => this.trendFiles()[this.id() ?? ''] ?? null);
  readonly stateMap = computed(() => this.stateMaps()[this.state() ?? ''] ?? null);

  readonly notice = computed(() => {
    const crop = this.crop();
    if (this.failed()) return "Prices couldn't load. Check your internet and try again.";
    if (!crop) return '';
    const date = new Date(crop.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    if (!this.online()) return `You're offline. These prices are from ${date}.`;
    if (this.fromCache()) return `Couldn't update. These prices are from ${date}.`;
    if (this.index()?.sample) return 'Sample prices. Real ones appear once the daily job runs.';
    return '';
  });

  private latest = 0; // ignore a slow reply if another vegetable was picked meanwhile

  recent(): string[] {
    const known = this.index()?.crops.map((c) => c.id) ?? [];
    return (saved.get('recent') || '').split(',').filter((id) => known.includes(id));
  }

  async load() {
    try {
      const [map, index] = await Promise.all([
        this.map() ?? read<IndiaShapes>('/map.json').then((r) => r.json),
        read<Index>('/data/index.json'),
      ]);
      this.map.set(map);
      this.index.set(index.json);
      this.mandiFiles.set({});
      this.trendFiles.set({});
      this.state.set(this.stateInLink());
      // Open on the vegetable with the biggest price spike today.
      await this.openCrop(this.id() ?? index.json.open);
      // Quietly save today's other vegetables, so all of them work offline.
      if (navigator.onLine) for (const { id } of index.json.crops) {
        if (id !== this.id()) fetch(cropFile(id)).catch(() => {});
        fetch(mandiFile(id)).catch(() => {});
        if (!this.trendFiles()[id]) fetch(trendFile(id)).catch(() => {});
      }
    } catch {
      this.failed.set(true);
    }
  }

  async openCrop(id: string) {
    const mine = ++this.latest;
    try {
      const { json, fromCache } = await read<Crop>(cropFile(id));
      if (mine !== this.latest) return;
      saved.set('recent', [id, ...this.recent().filter((r) => r !== id)].slice(0, 3).join());
      this.failed.set(false);
      this.fromCache.set(fromCache);
      this.crop.set(json);
      this.loadExtras();
    } catch {
      if (mine === this.latest) this.failed.set(true);
    }
  }

  /** The open state lives in the link, as in /#KA, so the phone's back button works. */
  stateInLink(): string | null {
    const code = location.hash.slice(1);
    return this.map()?.[code] ? code : null;
  }

  showState(code: string | null) {
    this.state.set(code);
    this.loadExtras();
  }

  /** The calendar, the mandis and the district map load after the prices. */
  private async loadExtras() {
    const id = this.id(), code = this.state();
    if (!id) return;
    this.mandisFailed.set(false);

    if (!this.trendFiles()[id]) {
      // The calendar is an extra, so the page works without it.
      read<Trend>(trendFile(id)).then(({ json }) => this.trendFiles.update((all) => ({ ...all, [id]: json })), () => {});
    }

    if (!code || !this.crop()!.states[code]) return;
    if (!this.mandiFiles()[id]) {
      try {
        const { json } = await read<Mandis>(mandiFile(id));
        this.mandiFiles.update((all) => ({ ...all, [id]: json }));
      } catch {
        if (this.state() === code && this.id() === id) this.mandisFailed.set(true);
        return;
      }
    }
    if (this.stateMaps()[code]) return;
    // The map is an extra: without it, the list still has every price.
    try {
      const { json } = await read<StateShapes>(`/maps/${code}.json`);
      this.stateMaps.update((all) => ({ ...all, [code]: json }));
    } catch { /* no map */ }
  }
}
