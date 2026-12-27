import { ApplicationConfig } from '@angular/core';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';

// The main build: Back and Forward restore the old position, any other
// navigation scrolls to the top. `ng build --configuration top` and
// `--configuration no-scrolling` swap this file for the two variants next to it.
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
  ],
};
