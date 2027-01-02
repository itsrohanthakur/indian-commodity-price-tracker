import { Component, computed, inject, signal } from '@angular/core';
import { compare, mandiCount, rupees } from './format';
import { Store } from './store';

@Component({
  selector: 'section[appStateList]',
  host: { class: 'states' },
  template: `
    <label for="find">Find a state</label>
    <input id="find" type="search" autocomplete="off" (input)="find.set($any($event.target).value)">
    <ul id="list">
      @for (row of rows(); track row.code) {
        <li>
          <button type="button" [attr.data-code]="row.code" (click)="open(row.code)">
            @if (row.s; as s) {
              <span><b>{{ row.name }}</b><small>{{ mandiCount(s.mandis) }} reported</small></span><span class="num"><b>{{ rupees(s.price) }}</b><small>{{ compare(s) }}</small></span>
            } @else {
              <span><b>{{ row.name }}</b><small>No report this week</small></span>
            }
          </button>
        </li>
      } @empty {
        @if (store.crop()) { <li><p>No state matches that name.</p></li> }
      }
    </ul>
  `,
})
export class StateList {
  readonly store = inject(Store);
  readonly find = signal('');
  readonly rupees = rupees;
  readonly compare = compare;
  readonly mandiCount = mandiCount;

  readonly rows = computed(() => {
    const states = this.store.crop()?.states, find = this.find().trim().toLowerCase();
    if (!states) return [];
    return Object.entries(this.store.map() ?? {})
      .map(([code, [, name]]) => ({ code, name, s: states[code] }))
      .filter((r) => r.name.toLowerCase().includes(find))
      .sort((a, b) => Number(!a.s) - Number(!b.s) || (b.s?.tonnes || 0) - (a.s?.tonnes || 0) || a.name.localeCompare(b.name));
  });

  open(code: string) {
    location.hash = code;
  }
}
