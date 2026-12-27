import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { API_URL } from './core/api.config';
import { ACCION, CarritoService } from './core/carrito.service';
import { ProductCard } from './compartido/tarjeta-perfume/tarjeta-perfume';
import { PackCard } from './compartido/tarjeta-pack/tarjeta-pack';
import { Perfume, Pack } from './core/api.modelos';

const perfume: Perfume = {
  id: 1,
  nombre: 'Perfume',
  marca: { id: 1, nombre: 'Marca' },
  publico: 'Unisex',
  descuento: 10,
  conStock: true,
  presentaciones: [3, 5, 10].map((ml) => ({
    ml,
    precio: ml * 10,
    precioFinal: ml * 9,
    stock: ml === 10 ? 0 : 2,
  })),
};
const pack: Pack = {
  id: 2,
  nombre: 'Pack',
  descuento: 18,
  mlPredeterminado: 3,
  tamanos: [3, 5],
  detalles: [],
  variantes: [
    { ml: 3, base: 60, total: 49.2, stock: 1 },
    { ml: 5, base: 100, total: 82, stock: 4 },
  ],
};

describe('Gotario', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('crea la aplicación', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });

  it('muestra el nombre de la tienda y el umbral recibido en la cabecera', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    http.expectOne('/api/configuracion').flush({ envioGratisDesde: 165 });
    http.expectOne('/api/carrito').flush({ carrito: { items: [], cantidad: 0 }, sugerencias: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('header .logo').textContent).toContain('gotario');
    expect(fixture.nativeElement.querySelector('.ship-bar').textContent).toContain('S/ 165.00');
  });
  it('preselecciona 5 ml, muestra el precio final y bloquea el tamaño agotado', () => {
    const fixture = TestBed.createComponent(ProductCard);
    fixture.componentRef.setInput('perfume', perfume);
    fixture.detectChanges();
    const el = fixture.nativeElement;
    expect(el.querySelector('.chip.on').textContent).toContain('5 ml');
    expect(el.querySelector('.precio').textContent).toContain('S/ 45.00');
    el.querySelector('.chip.out').click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.acciones button')).toHaveLength(1);
    expect(el.querySelector('.acciones button').disabled).toBe(true);
  });
  it('usa el total de cada variante del pack y prioriza 5 ml', () => {
    const fixture = TestBed.createComponent(PackCard);
    fixture.componentRef.setInput('pack', pack);
    fixture.detectChanges();
    const el = fixture.nativeElement;
    expect(el.querySelector('.precio strong').textContent).toContain('S/ 82.00');
    el.querySelector('.chip').click();
    fixture.detectChanges();
    expect(el.querySelector('.precio strong').textContent).toContain('S/ 49.20');
  });
  it('procesa las sugerencias y usa las acciones reales de Java', () => {
    const carrito = TestBed.inject(CarritoService);
    carrito.cargar().subscribe();
    http
      .expectOne('/api/carrito')
      .flush({
        carrito: { items: [], cantidad: 0 },
        sugerencias: [{ producto: perfume, presentacion: perfume.presentaciones[1] }],
      });
    expect(carrito.sugerencias()).toEqual([perfume]);
    for (const [accion, esperada] of [
      [ACCION.sumar, 'aumentar'],
      [ACCION.restar, 'disminuir'],
      [ACCION.duplicar, 'aumentar'],
      [ACCION.quitar, 'quitar'],
    ]) {
      carrito.editar('abc', accion).subscribe();
      const patch = http.expectOne({ method: 'PATCH', url: '/api/carrito/lineas/abc' });
      expect(patch.request.body).toEqual({ accion: esperada });
      patch.flush({ items: [], cantidad: 0, total: 12.5 });
      expect(carrito.resumen().total).toBe(12.5);
    }
  });
});
