import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Area, District, areasOf } from './districts';
import { rupees } from './format';
import { placeLabel, pointIn } from './labels';
import { sliceRef } from './slices';
import { Store, saved } from './store';

@Component({
  selector: 'section[appStateMap]',
  host: { class: 'state-map', id: 'state-map-box', '[hidden]': '!show()' },
  template: `
    <div class="sort" id="view" role="group" aria-label="Show on the map">
      <button type="button" data-view="price" [attr.aria-pressed]="view() === 'price'" (click)="setView('price')">Price</button>
      <button type="button" data-view="sold" [attr.aria-pressed]="view() === 'sold'" (click)="setView('sold')">Amount sold</button>
    </div>
    <svg id="state-map" role="img" [attr.viewBox]="show() ? '0 0 ' + shapes()!.w + ' ' + shapes()!.h : null"
         [attr.width]="shapes()?.w" [attr.aria-label]="'Map of ' + store.stateName() + ' by district. The same figures are in the list below.'"
         (click)="tap($event)">
      @for (a of drawing().land; track a.name) {
        <svg:path [attr.class]="a.look" [attr.data-name]="a.name" [attr.d]="a.d" />
      }
      @for (c of drawing().costs; track c.name) {
        <svg:text [attr.class]="'cost p' + c.shade" [attr.x]="c.x" [attr.y]="c.y" text-anchor="middle">{{ c.text }}</svg:text>
      }
      @if (view() === 'sold') {
        <svg:g class="slices">
          @for (s of drawing().discs; track s.name) {
            <svg:use [attr.href]="s.ref" [attr.transform]="s.transform" />
          }
        </svg:g>
      }
      @for (t of drawing().tags; track t.name) {
        <svg:text class="tag" [attr.x]="t.x" [attr.y]="t.y" [attr.text-anchor]="t.a">{{ t.text }}</svg:text>
      }
    </svg>
    <div class="key" id="state-key">
      @if (view() === 'price') {
        @if (drawing().range; as range) {
          <span>{{ range[0] }}</span><span class="shades" aria-hidden="true">@for (n of [0, 1, 2, 3, 4]; track n) {<i [class]="'p' + n"></i>}</span><span>{{ range[1] }}</span>
        }
        <i class="none" aria-hidden="true"></i><span>No report</span>
      } @else {
        <span>Bigger slice, more {{ store.crop()?.name?.toLowerCase() }} sold</span>
      }
    </div>
  `,
})
export class StateMap {
  readonly store = inject(Store);
  readonly districts = input.required<District[]>();
  /** The feed's names for the district that was tapped. */
  readonly picked = output<string[]>();

  readonly view = signal<'price' | 'sold'>(saved.get('view') === 'sold' ? 'sold' : 'price');
  readonly shapes = this.store.stateMap;
  private readonly areas = computed(() => {
    const map = this.shapes();
    return map ? areasOf(map, this.districts()) : [];
  });
  readonly show = computed(() => {
    const map = this.shapes();
    return !!map && Object.keys(map.districts).length >= 2 && this.areas().length > 0;
  });

  readonly drawing = computed(() => {
    const empty = { land: [], costs: [], discs: [], tags: [], range: null as string[] | null };
    if (!this.show()) return empty;
    const map = this.shapes()!, areas = this.areas(), byPrice = this.view() === 'price';
    const byName = new Map(areas.map((a) => [a.name, a]));
    const low = Math.min(...areas.map((a) => a.price)), high = Math.max(...areas.map((a) => a.price));
    const shade = (a: Area) => (high - low < 1 ? 2 : Math.min(4, Math.floor(((a.price - low) / (high - low)) * 5)));
    const land = Object.keys(map.districts).map((name) => {
      const a = byName.get(name);
      return { name, d: map.districts[name][0], look: `area${byPrice ? (a ? ` p${shade(a)}` : '') : ' sold'}` };
    });

    if (byPrice) {
      const costs = areas.filter((a) => a.room >= 11)
        .map((a) => ({ name: a.name, shade: shade(a), x: a.x, y: a.y + 5, text: rupees(a.price) }));
      return { ...empty, land, costs, range: high - low < 1 ? null : [rupees(low), rupees(high)] };
    }

    const most = Math.max(...areas.map((a) => a.sold)) || 1, used: Parameters<typeof placeLabel>[3] = [];
    const biggest = Math.min(36, 210 / Math.sqrt(areas.length)); // smaller when the map is crowded
    const all = areas.map((a) => ({ ...a, r: Math.max(3, biggest * Math.sqrt(a.sold / most)), up: 0 })).sort((a, b) => b.r - a.r);
    const discs = all.map((s) => ({ name: s.name, ref: sliceRef(this.store.id()!, s.r), transform: `translate(${s.x} ${s.y}) scale(${s.r.toFixed(2)})` }));
    const tags = all.slice(0, 3).map((s) => ({ name: s.name, text: s.feed[0], ...placeLabel(s, s.feed[0], all, used, map.w) }));
    return { ...empty, land, discs, tags };
  });

  setView(view: 'price' | 'sold') {
    this.view.set(view);
    saved.set('view', view);
  }

  // Tapping a district goes to it in the list. Small ones are easy to miss, so a near miss counts.
  tap(e: MouseEvent) {
    const areas = this.areas(), p = pointIn(e.currentTarget as Element, e);
    const near = areas.map((a) => ({ a, away: Math.hypot(a.x - p.x, a.y - p.y) })).sort((a, b) => a.away - b.away)[0];
    const area = areas.find((a) => a.name === (e.target as SVGElement).dataset['name']) || (near && near.away < 18 ? near.a : null);
    if (area) this.picked.emit(area.feed);
  }
}
