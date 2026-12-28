import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AdminService } from './admin.service';
import { ToastService } from '../core/avisos.service';

export const sessionGuard: CanActivateFn = () => {
  const api = inject(AdminService),
    router = inject(Router),
    toast = inject(ToastService);
  const previous = api.user();
  return api.session().pipe(
    map(({ user }) => {
      if (user?.role === 'ADMIN') return true;
      if (previous) toast.show('Tu sesión expiró', 'err');
      return router.parseUrl('/admin');
    }),
    catchError(() => {
      api.user.set(null);
      return of(router.parseUrl('/admin'));
    }),
  );
};
