import { Injectable, effect, inject, signal } from '@angular/core';
import { Store, saved } from './store';

const root = document.documentElement;

/** Light or dark, and the colours of the open vegetable. */
@Injectable({ providedIn: 'root' })
export class Theme {
  // index.html sets the mode before the first paint.
  readonly mode = signal(root.dataset['mode'] === 'dark' ? 'dark' : 'light');

  constructor() {
    const store = inject(Store);
    effect(() => {
      root.dataset['mode'] = this.mode();
      const id = store.id();
      if (id) root.dataset['crop'] = id;
      const colour = getComputedStyle(root).getPropertyValue('--bg').trim();
      document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = colour;
    });
    // Follow the phone's setting until the person picks a mode themselves.
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      if (!saved.get('mode')) this.mode.set(e.matches ? 'dark' : 'light');
    });
  }

  toggle() {
    const next = this.mode() === 'dark' ? 'light' : 'dark';
    saved.set('mode', next);
    this.mode.set(next);
  }
}
