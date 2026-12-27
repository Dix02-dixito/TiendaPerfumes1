import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../core/api.config';
import { CarritoItem, ResumenCarrito } from '../../core/api.modelos';
import { agruparBolsa } from '../../compartido/agrupar-bolsa';
import { Delivery, mensajePedido } from './entrega';

const item: CarritoItem = {
  productoId: 1,
  lineaId: 'uno',
  nombre: 'Sauvage',
  ml: 5,
  cantidad: 2,
  precio: 30.6,
  precioBase: 34,
  descuento: 10,
  ahorro: 6.8,
  subtotal: 61.2,
};
const carrito: ResumenCarrito = {
  items: [item],
  cantidad: 2,
  subtotal: 68,
  ahorro: 6.8,
  total: 61.2,
  falta: 87.8,
  porcentaje: 41,
  gratis: false,
};
const datos = { nombreCliente: 'Ana Pérez', telefono: '987654321', aceptaTerminos: true };
const url = '/api/carrito/entrega';
describe('Bolsa y entrega', () => {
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
  function iniciar() {
    const fixture = TestBed.createComponent(Delivery);
    http.expectOne(url).flush({ carrito, puntos: [] });
    fixture.detectChanges();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    return { fixture, form, pagina: fixture.componentInstance };
  }
  it('conserva los grupos duplicados y usa los subtotales de las líneas', () => {
    const filas = agruparBolsa([
      item,
      { ...item, lineaId: 'a', grupoPack: 'p' },
      { ...item, lineaId: 'b', grupoPack: 'p' },
      { ...item, lineaId: 'c', grupoPack: 'q' },
    ]);
    expect(filas.map((f) => f.total)).toEqual([61.2, 122.4, 61.2]);
    expect(filas[1].ahorro).toBe(13.6);
  });
  it('bloquea contra entrega sin puntos y enfoca el primer campo incorrecto', () => {
    const { fixture, form, pagina } = iniciar();
    expect(form.querySelectorAll('button')[1].disabled).toBe(true);
    pagina.confirmar(form);
    fixture.detectChanges();
    expect(document.activeElement).toBe(form.elements.namedItem('nombreCliente'));
    expect(form.textContent).toContain('Acepta los términos para continuar.');
    http.expectNone(url);
  });
  it('en Shalom enfoca el DNI antes del celular y excluye el envío gratis', () => {
    const { fixture, pagina, form } = iniciar();
    pagina.cambiar('SHALOM');
    pagina.datos.update((d) => ({ ...d, nombreCliente: 'Ana Pérez' }));
    pagina.carrito.resumen.set({ ...carrito, gratis: true });
    fixture.detectChanges();
    pagina.confirmar(form);
    expect(document.activeElement).toBe(form.elements.namedItem('dni'));
    expect(pagina.gratis()).toBe(false);
    http.expectNone(url);
  });
  it('evita confirmar una bolsa distinta aunque el total sea idéntico', () => {
    const { pagina, form } = iniciar();
    pagina.datos.update((d) => ({ ...d, ...datos, direccion: 'Av. Lima 200' }));
    pagina.acepta.set(true);
    pagina.confirmar(form);
    http
      .expectOne(url)
      .flush({ carrito: { ...carrito, items: [{ ...item, lineaId: 'otro' }] }, puntos: [] });
    expect(pagina.error()).toContain('Tu carrito cambió');
    http.expectNone({ method: 'POST', url });
  });
  it('envía el total visto una sola vez y respeta el rechazo por stock', () => {
    const { pagina, form } = iniciar();
    pagina.datos.update((d) => ({
      ...d,
      ...datos,
      direccion: 'Av. Lima 200',
      referencia: 'Parque',
    }));
    pagina.acepta.set(true);
    pagina.confirmar(form);
    pagina.confirmar(form);
    http.expectOne(url).flush({ carrito, puntos: [] });
    http.expectOne('/api/productos/1').flush({ producto: { marca: { nombre: 'Dior' } } });
    const post = http.expectOne({ method: 'POST', url });
    expect(post.request.body).toEqual({
      datos: { ...datos, modalidad: 'LIMA', direccion: 'Av. Lima 200 · Referencia: Parque' },
      totalVisto: 61.2,
    });
    post.flush(
      { message: 'Stock insuficiente de Sauvage.' },
      { status: 400, statusText: 'Bad Request' },
    );
    expect(pagina.sinStock()).toBe(true);
    expect(pagina.enlace()).toBe('');
    expect(pagina.enviando()).toBe(false);
  });
  it('muestra solo los datos de la modalidad activa y el importe recibido', () => {
    const texto = mensajePedido(
      carrito,
      {
        ...datos,
        modalidad: 'SHALOM',
        agencia: 'Cusco',
        dni: '01234567',
        direccion: 'Dato de otra modalidad',
      },
      undefined,
      new Map([[1, 'Dior']]),
      'Por confirmar',
    );
    expect(texto).toContain('Dior Sauvage, decant 5 ml × 2: S/ 61.20');
    expect(texto).toContain('DNI: 01234567');
    expect(texto).toContain('Envío: Por confirmar');
    expect(texto).not.toContain('otra modalidad');
  });
});
