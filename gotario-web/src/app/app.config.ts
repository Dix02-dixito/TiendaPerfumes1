import {adminInterceptor} from './admin/admin.interceptor';
import { ViewportScroller } from '@angular/common';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { apiInterceptor } from './core/api.interceptor';
import { routes } from './app.rutas';
import { API_URL } from './core/api.config';
import { environment } from '../environments/environment';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    provideAppInitializer(() => {
      inject(ViewportScroller).setOffset(() => [
        0,
        (document.querySelector('app-header')?.clientHeight ?? 0) + 16,
      ]);
    }),
    provideHttpClient(withFetch(), withInterceptors([adminInterceptor, apiInterceptor])),
    { provide: API_URL, useValue: environment.apiUrl },
  ],
};
