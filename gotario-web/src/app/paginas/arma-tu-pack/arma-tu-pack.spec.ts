import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../core/api.config';
import { Perfume, ResumenPack } from '../../core/api.modelos';
import { ToastService } from '../../core/avisos.service';
import { PackBuilder } from './arma-tu-pack';

const vacio: ResumenPack = {
  items: [],
  subtotal: 0,
  total: 0,
  ahorro: 0,
  unidades: 0,
  perfumes: 0,
  faltantes: 3,
  listo: false,
};
const perfume: Perfume = {
  id: 17,
  nombre: 'Prueba',
  marca: { id: 2, nombre: 'Marca' },
  publico: 'Unisex',
  conStock: true,
  descuento: 0,
  presentaciones: [3, 5, 10].map((ml) => ({
    ml,
    stock: ml === 10 ? 0 : 1,
    precio: 35,
    precioFinal: 35,
  })),
};
const uno: ResumenPack = {
  ...vacio,
  items: [{ productoId: 17, nombre: 'Prueba', ml: 5, cantidad: 1, precio: 35, subtotal: 35 }],
  subtotal: 35,
  total: 35,
  perfumes: 1,
  unidades: 1,
  faltantes: 2,
};

describe('Arma tu pack', () => {
  let http: HttpTestingController;
  const url = '/api/pack-personalizado';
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
    localStorage.removeItem('gotario.pack.v1');
  });
  afterEach(() => {
    http.verify();
    localStorage.removeItem('gotario.pack.v1');
  });
  async function iniciar(pack: ResumenPack) {
    const fixture = TestBed.createComponent(PackBuilder);
    http
      .expectOne('/api/configuracion')
      .flush({ descuentoPack: 13, tamanos: [3, 5, 10], envioGratisDesde: 149, moneda: 'PEN' });
    http.expectOne('/api/productos').flush({ items: [perfume], pagina: 1, paginas: 1, total: 1 });
    http.expectOne(url).flush(pack);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('muestra el porcentaje configurado, tres espacios y bloquea el envío de una selección incompleta', async () => {
    const f = await iniciar(vacio);
    expect(f.nativeElement.querySelector('app-pack-tray h2').textContent).toContain('13%');
    expect(f.nativeElement.querySelectorAll('app-pack-tray .vacio')).toHaveLength(3);
    expect(f.nativeElement.querySelector('.resumen .btn').disabled).toBe(true);
    expect(f.nativeElement.querySelector('.chip.on').textContent).toContain('5 ml');
    await f.componentInstance.agregar();
    http.expectNone(url + '/carrito');
  });
  it('rechaza un tamaño agotado y mantiene el tamaño de la sesión', async () => {
    const f = await iniciar(uno);
    f.nativeElement.querySelector('.chip.out').click();
    expect(f.componentInstance.seleccion().get(17)).toBe(5);
    expect(TestBed.inject(ToastService).toasts().at(-1)?.kind).toBe('err');
    http.expectNone(url);
  });
  it('sustituye el tamaño una sola vez y usa los importes que devuelve Java', async () => {
    const f = await iniciar(uno);
    const pagina = f.componentInstance;
    const modificar = pagina.elegir(17, 3);
    void pagina.elegir(17, 3);
    const solicitud = http.expectOne({ method: 'POST', url });
    expect(solicitud.request.body).toEqual({ productoId: 17, ml: 3 });
    solicitud.flush({
      ...uno,
      items: [{ ...uno.items[0], ml: 3, precio: 21.5, subtotal: 21.5 }],
      subtotal: 25,
      ahorro: 3.5,
      total: 21.5,
    });
    await modificar;
    f.detectChanges();
    expect(pagina.seleccion().size).toBe(1);
    expect(f.nativeElement.querySelector('.resumen .total').textContent).toContain('S/ 21.50');
    expect(localStorage.getItem('gotario.pack.v1')).toBe('[[17,3]]');
  });
});
