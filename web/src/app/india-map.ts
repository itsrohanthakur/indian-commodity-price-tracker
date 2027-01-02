import { Component, computed, inject } from '@angular/core';
import { MIN_MANDIS, SPIKE, change } from './format';
import { placeLabel, pointIn } from './labels';
import { sliceRef } from './slices';
import { Store } from './store';

@Component({
  selector: 'svg[appIndiaMap]',
  host: {
    viewBox: '0 0 366 410',
    role: 'img',
    'aria-label': 'Map of India. Each state is a sliced crop, sized by how much was sold. The same figures are in the list of states below.',
    '(click)': 'tap($event)',
  },
  template: `
    @for (land of lands(); track land.code) {
      <svg:path class="land" [attr.data-code]="land.code" [attr.d]="land.d" />
    }
    <svg:g class="slices">
      @for (s of discs(); track s.code) {
        <svg:use [attr.href]="s.ref" [attr.transform]="s.transform" />
      }
    </svg:g>
    @for (s of spikes(); track s.code) {
      <svg:circle class="halo" [attr.cx]="s.x" [attr.cy]="s.y" [attr.r]="(s.r + 6).toFixed(1)" />
    }
    @for (tag of tags(); track tag.code) {
      <svg:text class="tag" [attr.x]="tag.x" [attr.y]="tag.y" [attr.text-anchor]="tag.a">{{ tag.text }}</svg:text>
    }
  `,
})
export class IndiaMap {
  private readonly store = inject(Store);

  readonly lands = computed(() => Object.entries(this.store.map() ?? {}).map(([code, [d]]) => ({ code, d })));

  readonly discs = computed(() => {
    const crop = this.store.crop(), map = this.store.map();
    if (!crop || !map) return [];
    const most = Math.max(...Object.values(crop.states).map((s) => s.tonnes));
    return Object.entries(crop.states)
      .filter(([code]) => map[code])
      .map(([code, s]) => {
        const [, name, x, y] = map[code];
        const r = Math.max(3.5, 42 * Math.sqrt(s.tonnes / most));
        const up = s.normal && (s.compared ?? s.mandis) >= MIN_MANDIS ? change(s) : 0;
        return { code, name, x, y, r, up, ref: sliceRef(crop.id, r), transform: `translate(${x} ${y}) scale(${r.toFixed(2)})` };
      })
      .sort((a, b) => b.r - a.r);
  });

  readonly spikes = computed(() => this.discs().filter((s) => s.up >= SPIKE).sort((a, b) => b.up - a.up).slice(0, 3));

  readonly tags = computed(() => {
    const all = this.discs(), used: Parameters<typeof placeLabel>[3] = [];
    const named = [...new Set([...this.spikes(), all[0]])].filter(Boolean);
    return named.map((s) => {
      const text = s.up >= SPIKE ? `${s.name} +${s.up}%` : s.name;
      return { code: s.code, text, ...placeLabel(s, text, all, used) };
    });
  });

  // A tap picks the slice under the finger, or else the state that was tapped.
  tap(e: MouseEvent) {
    if (!this.store.crop()) return;
    const target = e.target as SVGElement, p = pointIn(e.currentTarget as Element, e);
    const hit = this.discs()
      .map((s) => ({ code: s.code, away: Math.hypot(s.x - p.x, s.y - p.y) - s.r }))
      .sort((a, b) => a.away - b.away)[0];
    const code = hit && hit.away < 4 ? hit.code : target.dataset['code'];
    if (code) location.hash = code;
  }
}
