import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../core/avisos.service';
import { AdminService } from './admin.service';

// Se ejecuta por fuera del reintento CSRF de apiInterceptor.
export const adminInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.includes('/api/admin/') && !req.url.endsWith('/api/sesion')) return next(req);
  const service = inject(AdminService),
    toast = inject(ToastService),
    router = inject(Router);
  return next(req).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && req.url.includes('/api/admin/')) {
        if (service.user()) toast.show('Tu sesión expiró', 'err');
        service.user.set(null);
        void router.navigateByUrl('/admin', { replaceUrl: true });
      } else if (e.status === 403) toast.show('No tienes permiso', 'err');
      return throwError(() => e);
    }),
  );
};
