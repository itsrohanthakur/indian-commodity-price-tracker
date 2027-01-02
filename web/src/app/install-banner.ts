import { Component, signal } from '@angular/core';

interface InstallEvent extends Event {
  prompt(): void;
  userChoice: Promise<unknown>;
}

const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone;
const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
// iPhones have no install prompt, so explain the steps.
const steps = iPhone && !installed;

@Component({
  selector: 'section[appInstallBanner]',
  host: {
    class: 'install',
    id: 'install',
    '[hidden]': '!text()',
    '(window:beforeinstallprompt)': 'offer($event)',
    '(window:appinstalled)': "text.set('')",
  },
  template: `
    <p id="install-text">{{ text() }}</p>
    <button id="install-button" type="button" [hidden]="steps" (click)="install()">Install app</button>
  `,
})
export class InstallBanner {
  readonly steps = steps;
  readonly text = signal(steps ? 'To install: tap Share, then Add to Home Screen.' : '');
  private event: InstallEvent | null = null;

  offer(e: Event) {
    e.preventDefault(); // we show our own button instead
    this.event = e as InstallEvent;
    this.text.set('Keep mandi prices on your home screen. They open even without internet.');
  }

  async install() {
    if (!this.event) return;
    this.event.prompt();
    await this.event.userChoice;
    this.event = null;
    this.text.set('');
  }
}
