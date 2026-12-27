import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';

// The router's defaults: no withInMemoryScrolling at all.
export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes)],
};
