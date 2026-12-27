import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { CsrfService, CsrfInfo } from './csrf.service';

const SAFE = ['GET', 'HEAD', 'OPTIONS'];

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.includes('/api')) return next(req);

  // Envía la cookie de sesión (necesaria para la bolsa y la administración)
  const base = req.clone({ withCredentials: true });
  if (SAFE.includes(req.method) || req.url.endsWith('/csrf')) return next(base);

  const csrf = inject(CsrfService);
  const send = (t: CsrfInfo) => next(base.clone({ setHeaders: { [t.headerName]: t.token } }));

  return csrf.get().pipe(
    switchMap(send),
    // Si el token venció, pide uno nuevo y reintenta una sola vez
    catchError((e: HttpErrorResponse) =>
      e.status === 403 ? csrf.get(true).pipe(switchMap(send)) : throwError(() => e)),
  );
};