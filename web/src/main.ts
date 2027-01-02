import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';

bootstrapApplication(App).catch((error) => console.error(error));

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
