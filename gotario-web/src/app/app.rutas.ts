import { Routes } from '@angular/router';

const pronto = (title: string) => ({
  loadComponent: () => import('./paginas/pendiente/pendiente').then(m => m.Pendiente),
  data: { title },
});

export const routes: Routes = [
  { path: '', title: 'Gotario | Decants de perfumes originales', loadComponent: () => import('./paginas/inicio/inicio').then(m => m.Home) },
  { path: 'catalogo', title: 'Catálogo | Gotario', loadComponent: () => import('./paginas/catalogo/catalogo').then(m => m.Catalog) },
  { path: 'perfume/:id', title: 'Perfume | Gotario', loadComponent: () => import('./paginas/perfume/perfume').then(m => m.PerfumeDetail) },
  { path: 'promociones', title: 'Promociones | Gotario', loadComponent: () => import('./paginas/promociones/promociones').then(m => m.Promotions) },
  { path: 'promociones/:id', title: 'Pack | Gotario', loadComponent: () => import('./paginas/promociones/detalle-pack/detalle-pack').then(m => m.PackDetail) },
  { path: 'arma-tu-pack', title: 'Arma tu pack | Gotario', ...pronto('Arma tu pack') },
  { path: 'bolsa', redirectTo: 'carrito', pathMatch: 'full' },
  { path: 'carrito', title: 'Mi bolsa | Gotario', data: { completa: true }, loadComponent: () => import('./estructura/bolsa-lateral/bolsa-lateral').then(m => m.CartDrawer) },
  { path: 'entrega', title: 'Entrega | Gotario', ...pronto('Entrega') },
  { path: 'contacto', title: 'Contacto | Gotario', ...pronto('Contacto') },
  { path: 'legal/:doc', title: 'Información legal | Gotario', ...pronto('Información legal') },
  { path: 'admin', title: 'Mi cuenta | Gotario', ...pronto('Administración') },
  { path: '**', title: 'No encontrada | Gotario', ...pronto('Página no encontrada') },
];
