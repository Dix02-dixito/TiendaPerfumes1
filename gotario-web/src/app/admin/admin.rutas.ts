import { Routes } from '@angular/router';
import { sessionGuard } from './sesion.guard';
import type { AdminPage } from './pagina';

const pending = (page: AdminPage) => page.leave();
export const adminRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Mi cuenta | Gotario',
    loadComponent: () => import('./login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivateChild: [sessionGuard],
    loadComponent: () => import('./estructura/estructura').then((m) => m.AdminLayout),
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard | Gotario',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'productos',
        title: 'Productos y stock | Gotario',
        loadComponent: () => import('./productos/productos').then((m) => m.Products),
      },
      {
        path: 'productos/:id',
        title: 'Perfume | Gotario',
        canDeactivate: [pending],
        loadComponent: () => import('./productos/formulario/formulario').then((m) => m.ProductForm),
      },
      {
        path: 'marcas',
        title: 'Marcas | Gotario',
        loadComponent: () => import('./marcas/marcas').then((m) => m.Brands),
      },
      {
        path: 'orden',
        title: 'Orden y destacados | Gotario',
        canDeactivate: [pending],
        loadComponent: () => import('./orden/orden').then((m) => m.OrderDisplay),
      },
      {
        path: 'nuevos-ingresos',
        title: 'Nuevos ingresos | Gotario',
        canDeactivate: [pending],
        loadComponent: () => import('./nuevos-ingresos/nuevos-ingresos').then((m) => m.Arrivals),
      },
      {
        path: 'banner',
        title: 'Banner | Gotario',
        canDeactivate: [pending],
        loadComponent: () => import('./banner/banner').then((m) => m.Banner),
      },
      {
        path: 'promociones',
        title: 'Promociones y packs | Gotario',
        loadComponent: () => import('./promociones/promociones').then((m) => m.Promotions),
      },
      {
        path: 'promociones/:id',
        title: 'Promoción | Gotario',
        canDeactivate: [pending],
        loadComponent: () =>
          import('./promociones/formulario/formulario').then((m) => m.PromotionForm),
      },
      {
        path: 'puntos',
        title: 'Puntos contra entrega | Gotario',
        loadComponent: () => import('./puntos/puntos').then((m) => m.Points),
      },
      {
        path: 'pedidos',
        title: 'Pedidos | Gotario',
        loadComponent: () => import('./pedidos/pedidos').then((m) => m.Orders),
      },
      {
        path: 'pedidos/nuevo',
        title: 'Registrar venta | Gotario',
        canDeactivate: [pending],
        loadComponent: () =>
          import('./pedidos/registrar-venta/registrar-venta').then((m) => m.RegisterSale),
      },
      {
        path: 'pedidos/:id',
        title: 'Detalle de pedido | Gotario',
        loadComponent: () => import('./pedidos/detalle/detalle').then((m) => m.OrderDetail),
      },
      { path: '**', redirectTo: 'dashboard' },
    ],
  },
];
