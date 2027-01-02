import { Component, input } from '@angular/core';

@Component({
  selector: 'svg[appSliceIcon]',
  host: { class: 'icon', viewBox: '-1.02 -1.02 2.04 2.04', 'aria-hidden': 'true' },
  template: `<svg:use [attr.href]="'#slice-' + appSliceIcon()" />`,
})
export class SliceIcon {
  readonly appSliceIcon = input.required<string>();
}
