import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Mandi, SORT, Sort, districtsOf } from './districts';
import { compare, day, mandiCount, rupees, tonnes } from './format';
import { PriceCalendar } from './price-calendar';
import { StateMap } from './state-map';
import { Store } from './store';

@Component({
  selector: 'div[appStatePage]',
  imports: [PriceCalendar, StateMap],
  host: { id: 'state' },
  template: `
    <button class="back" id="back" type="button" (click)="back()">All India</button>
    <h1 id="state-title" tabindex="-1" #title>{{ store.crop()?.name }} in {{ store.stateName() }}</h1>
    <div class="price" id="state-price">{{ prices() ? rupees(prices()!.price) : '–' }}</div>
    <div id="state-note">{{ note() }}</div>
    <section appStateMap [districts]="districts()" (picked)="goTo($event)"></section>
    @if (store.state()) { <section appPriceCalendar></section> }
    <section class="split" id="split">
      <h2 id="split-title">{{ heading() }}</h2>
      <div id="split-tools" [hidden]="rows().length < 2">
        <div class="sort" id="sort" role="group" aria-label="Sort by">
          @for (s of sorts; track s[0]) {
            <button type="button" [attr.data-sort]="s[0]" [attr.aria-pressed]="sort() === s[0]" (click)="sortBy(s[0])">{{ s[1] }}</button>
          }
        </div>
        <label for="find-mandi">Find a district or mandi</label>
        <input id="find-mandi" type="search" autocomplete="off" #input [value]="find()" (input)="search(input.value)">
      </div>
      <div id="districts" #list>
        @if (rows().length) {
          @for (d of shown(); track d.name) {
            <div class="district" [class.hit]="hits().includes(d.name)" [attr.data-name]="d.name">
              <div class="line"><h3>{{ d.name }}</h3><b>{{ rupees(d.price) }}</b></div>
              <div class="bar"><i [style.width]="d.width"></i></div>
              @if (d.one; as one) {
                <small>{{ one.mandi === d.name ? '' : one.mandi + ', ' }}{{ about(one) }}</small>
              } @else {
                <small>{{ d.rows.length }} mandis, {{ tonnes(d.sold) }}</small>
                <ul>
                  @for (r of d.sorted; track $index) {
                    <li><div class="line"><span>{{ r.mandi }}</span><b>{{ rupees(r.price) }}</b></div><small>{{ about(r) }}</small></li>
                  }
                </ul>
              }
            </div>
          } @empty {
            <p>No district or mandi matches that name.</p>
          }
        }
      </div>
    </section>
  `,
})
export class StatePage {
  readonly store = inject(Store);
  private readonly injector = inject(Injector);
  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');

  readonly rupees = rupees;
  readonly tonnes = tonnes;
  readonly sorts: [Sort, string][] = [['sold', 'Most sold'], ['low', 'Lowest price'], ['high', 'Highest price']];
  readonly sort = signal<Sort>('sold');
  readonly find = signal('');
  readonly hits = signal<string[]>([]);

  readonly prices = computed(() => this.store.crop()?.states[this.store.state() ?? '']);

  readonly note = computed(() => {
    const s = this.prices();
    return s ? `per kg, ${compare(s)}. ${mandiCount(s.mandis)} sold ${tonnes(s.tonnes)} on ${day(s.date)}.`
      : 'No mandi here reported this vegetable in the past week.';
  });

  readonly districts = computed(() => {
    const mandis = this.store.mandis();
    return mandis && this.prices() ? districtsOf(mandis, this.store.state()!) : [];
  });

  readonly rows = computed(() => this.districts().flatMap((d) => d.rows));

  readonly heading = computed(() => {
    if (!this.prices()) return '';
    if (this.store.mandisFailed()) return "Mandi prices couldn't load. Check your internet and try again.";
    if (!this.store.mandis()) return 'Loading mandis';
    const every = this.rows();
    if (!every.length) return 'No mandi details yet';
    if (every.length === 1) return 'One mandi reported';
    const low = every.reduce((a, b) => (b.price < a.price ? b : a)), high = every.reduce((a, b) => (b.price > a.price ? b : a));
    return rupees(low.price) === rupees(high.price) ? `About ${rupees(low.price)} in every mandi`
      : `From ${rupees(low.price)} in ${low.mandi} to ${rupees(high.price)} in ${high.mandi}`;
  });

  readonly shown = computed(() => {
    const all = this.districts(), find = this.find().trim().toLowerCase(), order = SORT[this.sort()];
    const top = Math.max(...all.map((d) => d.price));
    return all
      .map((d) => (d.name.toLowerCase().includes(find) ? d
        : { ...d, rows: d.rows.filter((r) => r.mandi.toLowerCase().includes(find)) }))
      .filter((d) => d.rows.length)
      .sort(order)
      .map((d) => ({
        ...d,
        width: `${((d.price / top) * 100).toFixed(1)}%`,
        one: d.rows.length === 1 ? d.rows[0] : null,
        sorted: [...d.rows].sort(order),
      }));
  });

  constructor() {
    // A new state starts with an empty search. A new vegetable keeps it.
    effect(() => { this.store.state(); untracked(() => this.find.set('')); });
    effect(() => { this.store.state(); this.store.id(); untracked(() => this.hits.set([])); });
  }

  about(r: Mandi) {
    return [tonnes(r.sold), r.normal ? compare(r) : '', r.date ? day(r.date) : ''].filter(Boolean).join(', ');
  }

  sortBy(sort: Sort) {
    this.sort.set(sort);
    this.hits.set([]);
  }

  search(text: string) {
    this.find.set(text);
    this.hits.set([]);
  }

  goTo(names: string[]) {
    this.find.set('');
    this.hits.set(names);
    afterNextRender(() => {
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.list().nativeElement.querySelector('.hit')?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    }, { injector: this.injector });
  }

  focusTitle() {
    this.title().nativeElement.focus({ preventScroll: true });
  }

  back() {
    // Handled by the app, which knows whether the person came from the India page.
    dispatchEvent(new CustomEvent('leave-state'));
  }
}
