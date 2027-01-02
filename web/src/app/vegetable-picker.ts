import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { rupees } from './format';
import { SliceIcon } from './slice-icon';
import { Store } from './store';

@Component({
  selector: 'dialog[appVegetablePicker]',
  imports: [SliceIcon],
  host: { id: 'picker', 'aria-labelledby': 'picker-title' },
  template: `
    <div class="picker-top">
      <h2 id="picker-title">Pick a vegetable</h2>
      <button id="picker-close" type="button" (click)="close()">Close</button>
    </div>
    <div class="tiles" id="tiles">
      @for (c of crops(); track c.id) {
        <button type="button" [attr.data-id]="c.id" [attr.data-crop]="c.id" [attr.aria-pressed]="c.id === store.id()" (click)="pick(c.id)">
          <svg [appSliceIcon]="c.id"></svg><b>{{ c.name }}</b><span>{{ rupees(c.price) }} per kg</span>
          @if (c.spike) { <span class="up">+{{ c.spike.up }}% in {{ c.spike.code }}</span> }
        </button>
      }
    </div>
  `,
})
export class VegetablePicker {
  readonly store = inject(Store);
  private readonly el = inject<ElementRef<HTMLDialogElement>>(ElementRef);
  readonly rupees = rupees;
  private readonly opened = signal(false);
  readonly crops = computed(() => (this.opened() ? this.store.index()?.crops ?? [] : []));

  open() {
    this.opened.set(true);
    this.el.nativeElement.showModal();
  }

  close() {
    this.el.nativeElement.close();
  }

  pick(id: string) {
    this.close();
    this.store.openCrop(id);
  }
}
