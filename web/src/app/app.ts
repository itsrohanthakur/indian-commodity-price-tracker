import { Component, ElementRef, Injector, afterNextRender, afterRenderEffect, computed, effect, inject, viewChild } from '@angular/core';
import { compare, day, rupees } from './format';
import { IndiaMap } from './india-map';
import { InstallBanner } from './install-banner';
import { PriceCalendar } from './price-calendar';
import { SliceIcon } from './slice-icon';
import { sliceDefs } from './slices';
import { StateList } from './state-list';
import { StatePage } from './state-page';
import { Store } from './store';
import { Theme } from './theme';
import { VegetablePicker } from './vegetable-picker';

@Component({
  selector: 'app-root',
  imports: [IndiaMap, InstallBanner, PriceCalendar, SliceIcon, StateList, StatePage, VegetablePicker],
  host: {
    '(window:hashchange)': 'route()',
    '(window:leave-state)': 'leaveState()',
    '(window:online)': 'store.online.set(true); store.load()',
    '(window:offline)': 'store.online.set(false)',
  },
  templateUrl: './app.html',
})
export class App {
  readonly store = inject(Store);
  readonly theme = inject(Theme);
  private readonly injector = inject(Injector);
  private readonly shapes = viewChild.required<ElementRef<SVGSVGElement>>('shapes');
  private readonly statePage = viewChild.required(StatePage);

  readonly rupees = rupees;
  readonly compare = compare;
  readonly day = day;

  readonly name = computed(() => this.store.index()?.crops.find((c) => c.id === this.store.id())?.name ?? '');

  /** The two vegetables shown beside the open one: the last picked, then the list's first. */
  readonly others = computed(() => {
    const index = this.store.index(), id = this.store.id();
    if (!index || !id) return [];
    const all = [...new Set([...this.store.recent(), ...index.crops.map((c) => c.id)])];
    return all.filter((other) => other !== id).slice(0, 2).map((other) => index.crops.find((c) => c.id === other)!);
  });

  private indiaScroll = 0;
  private cameFromIndia = false;

  constructor() {
    afterNextRender(() => { this.shapes().nativeElement.innerHTML = sliceDefs(); });
    effect(() => {
      const crop = this.store.crop();
      document.title = this.store.state() && crop ? `${crop.name} in ${this.store.stateName()}` : 'Mandi prices';
    });
    this.store.load();
  }

  route() {
    if (!this.store.crop()) return;
    const next = this.store.stateInLink(), now = this.store.state();
    if (next === now) return;
    if (!now) {
      this.indiaScroll = scrollY;
      this.cameFromIndia = true;
    }
    this.store.showState(next);
    afterNextRender(() => {
      scrollTo(0, next ? 0 : this.indiaScroll);
      if (next) this.statePage().focusTitle();
    }, { injector: this.injector });
  }

  leaveState() {
    if (this.cameFromIndia) history.back();
    else {
      history.replaceState(null, '', location.pathname);
      this.route();
    }
  }
}
