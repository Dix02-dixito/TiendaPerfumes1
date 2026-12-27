import { Routes } from '@angular/router';
import { documentoValido, tituloDocumento } from './paginas/legal/documentos';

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
  { path: 'arma-tu-pack', title: 'Arma tu pack | Gotario', loadComponent: () => import('./paginas/arma-tu-pack/arma-tu-pack').then(m => m.PackBuilder) },
  { path: 'bolsa', redirectTo: 'carrito', pathMatch: 'full' },
  { path: 'carrito', title: 'Mi bolsa | Gotario', loadComponent: () => import('./paginas/bolsa/bolsa').then(m => m.CartPage) },
  { path: 'entrega', title: 'Entrega | Gotario', loadComponent: () => import('./paginas/entrega/entrega').then(m => m.Delivery) },
  { path: 'contacto', title: 'Contacto | Gotario', loadComponent: () => import('./paginas/contacto/contacto').then(m => m.Contact) },
  { path: 'info/:tipo', canMatch: [documentoValido], title: tituloDocumento, loadComponent: () => import('./paginas/legal/legal').then(m => m.Legal) },
  { path: 'legal/:tipo', redirectTo: 'info/:tipo', pathMatch: 'full' },
  { path: 'admin', title: 'Mi cuenta | Gotario', ...pronto('Administración') },
  { path: '**', title: 'No encontrada | Gotario', loadComponent: () => import('./paginas/no-encontrado/no-encontrado').then(m => m.NotFound) },
];
