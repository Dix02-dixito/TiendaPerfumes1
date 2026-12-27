import { Routes } from '@angular/router';

const pronto = (title: string) => ({
  loadComponent: () => import('./paginas/pendiente/pendiente').then(m => m.Pendiente),
  data: { title },
});

export const routes: Routes = [
  { path: '', title: 'Gotario | Decants de perfumes originales', loadComponent: () => import('./paginas/inicio/inicio').then(m => m.Home) },
  { path: 'catalogo', title: 'Catálogo | Gotario', ...pronto('Catálogo') },
  { path: 'perfume/:id', title: 'Perfume | Gotario', ...pronto('Ficha del perfume') },
  { path: 'promociones', title: 'Promociones | Gotario', ...pronto('Promociones') },
  { path: 'promociones/:id', title: 'Pack | Gotario', ...pronto('Detalle del pack') },
  { path: 'arma-tu-pack', title: 'Arma tu pack | Gotario', ...pronto('Arma tu pack') },
  { path: 'bolsa', title: 'Mi bolsa | Gotario', ...pronto('Mi bolsa') },
  { path: 'entrega', title: 'Entrega | Gotario', ...pronto('Entrega') },
  { path: 'contacto', title: 'Contacto | Gotario', ...pronto('Contacto') },
  { path: 'legal/:doc', title: 'Información legal | Gotario', ...pronto('Información legal') },
  { path: 'admin', title: 'Mi cuenta | Gotario', ...pronto('Administración') },
  { path: '**', title: 'No encontrada | Gotario', ...pronto('Página no encontrada') },
];
