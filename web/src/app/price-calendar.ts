import { Component, ElementRef, afterRenderEffect, computed, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { CELL, calendarOf, plus } from './calendar';
import { day, rupees } from './format';
import { Store } from './store';

const BUBBLE = 104;

@Component({
  selector: 'section[appPriceCalendar]',
  host: { class: 'trend', id: 'trend', 'aria-labelledby': 'trend-title', '[hidden]': '!cal()' },
  template: `
    <h2 id="trend-title">{{ cal()?.title }}</h2>
    <div class="calendar">
      <div class="weekdays" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span></div>
      <div class="weeks" id="weeks" #weeks [class.more]="more()" (scroll)="fadeEdge()">
        <div class="days" id="days" #days role="group" aria-label="Price on each day. Use the arrow keys to move between days."
             [style.width.px]="cal()?.width" (click)="click($event)" (pointermove)="move($event)" (keydown)="key($event)">
          @if (cal(); as c) {
            @for (m of c.months; track m.x) {
              <span class="month" aria-hidden="true" [style.left.px]="m.x">{{ m.name }}</span>
            }
            @for (s of c.squares; track s.i) {
              <button type="button" [tabIndex]="s.i === chosen() ? 0 : -1" [attr.data-i]="s.i" [class]="s.shade"
                      [style.left.px]="s.left" [style.top.px]="s.top" [attr.aria-label]="s.label"
                      [attr.aria-pressed]="s.i === chosen() ? 'true' : null"></button>
            }
            <div class="bubble" id="bubble" aria-hidden="true" [style.left.px]="bubble().left" [style.top.px]="bubble().top">
              <b>{{ picked()?.price }}</b><span>{{ picked()?.date }}</span>
            </div>
          }
        </div>
      </div>
    </div>
    <div class="key" id="trend-key">
      @if (cal(); as c) {
        @if (!c.flat) {
          <span>{{ c.low }}</span><span class="shades" aria-hidden="true">@for (n of [0, 1, 2, 3, 4]; track n) {<i [class]="'p' + n"></i>}</span><span>{{ c.high }}</span>
        }
        <i class="none" aria-hidden="true"></i><span>No price</span>
      }
    </div>
    <div class="chosen"><b id="chosen-day">{{ picked()?.day }}</b><span id="chosen-price">{{ picked()?.text }}</span><span id="chosen-gap">{{ picked()?.gap }}</span></div>
  `,
})
export class PriceCalendar {
  private readonly store = inject(Store);
  private readonly weeks = viewChild.required<ElementRef<HTMLElement>>('weeks');
  private readonly days = viewChild.required<ElementRef<HTMLElement>>('days');

  readonly cal = computed(() => {
    const trend = this.store.trend(), state = this.store.state();
    if (!trend) return null;
    const line = state ? trend.states[state] : trend.india;
    return line ? calendarOf(line, trend.date) : null;
  });

  // Starts on the newest day. It is set before drawing, so the page keeps its height.
  readonly chosen = linkedSignal(() => this.cal()?.newest ?? -1);
  readonly bubble = signal({ left: 0, top: 0 });
  readonly more = signal(false);

  readonly picked = computed(() => {
    const c = this.cal(), i = this.chosen();
    if (!c || i < 0 || i >= c.prices.length) return null;
    const price = c.prices[i], date = plus(c.start, i), state = this.store.state();
    const gap = price === null ? 0 : Math.round(price) - Math.round(c.prices[c.newest]!);
    return {
      price: price === null ? 'No price' : rupees(price),
      date: day(date),
      day: new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
      text: price === null ? 'No price for this day' : `${rupees(price)} per kg ${state ? 'in ' + this.store.stateName() : 'across India'}`,
      gap: price === null ? '' : i === c.newest ? 'The latest price'
        : gap === 0 ? 'Same as the latest price' : `${rupees(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than on ${day(plus(c.start, c.newest))}`,
    };
  });

  constructor() {
    // Each new line of prices starts on its newest day, scrolled to the newest weeks.
    afterRenderEffect(() => {
      const c = this.cal();
      if (!c) return;
      untracked(() => {
        const weeks = this.weeks().nativeElement;
        weeks.scrollLeft = weeks.scrollWidth;
        this.fadeEdge();
        this.choose(c.newest);
      });
    });
  }

  choose(i: number) {
    this.chosen.set(i);
    const weeks = this.weeks().nativeElement, middle = Math.floor(i / 7) * CELL + 11 - BUBBLE / 2;
    this.bubble.set({
      left: Math.max(weeks.scrollLeft, Math.min(middle, weeks.scrollLeft + weeks.clientWidth - 23 - BUBBLE)),
      top: (i % 7) * CELL - 52,
    });
  }

  /** Fade the left edge while there are older weeks to scroll to. */
  fadeEdge() {
    this.more.set(this.weeks().nativeElement.scrollLeft > 4);
  }

  private square(e: Event) {
    const button = (e.target as Element).closest<HTMLElement>('button[data-i]');
    return button ? Number(button.dataset['i']) : null;
  }

  click(e: Event) {
    const i = this.square(e);
    if (i !== null) this.choose(i);
  }

  // pointermove, not pointerover, so a still mouse does nothing when the page redraws under it.
  move(e: PointerEvent) {
    const i = this.square(e);
    if (i !== null && e.pointerType === 'mouse' && i !== this.chosen()) this.choose(i);
  }

  key(e: KeyboardEvent) {
    const step = ({ ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 } as Record<string, number>)[e.key], i = this.square(e);
    if (!step || i === null) return;
    e.preventDefault();
    const next = this.days().nativeElement.querySelector<HTMLElement>(`[data-i="${i + step}"]`);
    if (next) {
      next.focus();
      this.choose(i + step);
    }
  }
}
