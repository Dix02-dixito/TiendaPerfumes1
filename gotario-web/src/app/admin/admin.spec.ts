import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { API_URL } from '../core/api.config';
import { apiInterceptor } from '../core/api.interceptor';
import { ToastService } from '../core/avisos.service';
import { AdminService } from './admin.service';
import { adminInterceptor } from './admin.interceptor';
import { RegisterSale } from './pedidos/registrar-venta/registrar-venta';
import { displayDate } from './pagina';
import { ProductInput } from './admin.modelos';

describe('Administración de Gotario', () => {
  let http: HttpTestingController, api: AdminService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([adminInterceptor, apiInterceptor])),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: '/api' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    api = TestBed.inject(AdminService);
  });
  afterEach(() => http.verify());
  function csrf(token = 'prueba') {
    http.expectOne('/api/csrf').flush({ token, headerName: 'X-CSRF-TOKEN' });
  }
  it('renueva CSRF una vez sin notificar un falso error de permisos', () => {
    api.saveBrand('Dior').subscribe();
    csrf();
    const first = http.expectOne('/api/admin/marcas');
    expect(first.request.withCredentials).toBe(true);
    expect(first.request.headers.get('X-CSRF-TOKEN')).toBe('prueba');
    first.flush({}, { status: 403, statusText: 'Forbidden' });
    csrf('nuevo');
    const second = http.expectOne('/api/admin/marcas');
    expect(second.request.headers.get('X-CSRF-TOKEN')).toBe('nuevo');
    second.flush(null);
    expect(TestBed.inject(ToastService).toasts()).toEqual([]);
  });
  it('limpia la sesión vencida y vuelve al acceso', () => {
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    api.user.set({ name: 'Prueba', email: 'test@example.test', role: 'ADMIN' });
    api.orders().subscribe({ error: () => {} });
    http.expectOne('/api/admin/pedidos').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(api.user()).toBeNull();
    expect(nav).toHaveBeenCalledWith('/admin', { replaceUrl: true });
    expect(TestBed.inject(ToastService).toasts()[0].text).toBe('Tu sesión expiró');
  });
  it('mantiene las seis posiciones al quitar una foto y sustituir la de 5 ml', () => {
    const model: ProductInput = {
      nombre: 'Ejemplo',
      marcaId: 7,
      publico: 'Unisex',
      ocasion: 'Día',
      notas: '',
      descuento: 10,
      version: 4,
      presentaciones: [3, 5, 10].map((ml) => ({ precio: ml * 5, stock: 8 })),
      fotos: {
        editada: true,
        fotoInicial: 'automatica',
        galeria: Array.from({ length: 6 }, (_, i) => ({
          id: i === 1 ? 31 : null,
          orden: i + 1,
          quitar: i === 1,
        })),
        tamanos: [3, 5, 10].map((ml) => ({
          origen: 'automatica',
          archivo: ml === 5 ? new File(['foto'], 'cinco.png') : null,
        })),
      },
    };
    api.saveProduct(model, 25).subscribe();
    csrf();
    const request = http.expectOne('/api/admin/productos/25');
    const form: FormData = request.request.body;
    expect(form.get('marca.id')).toBe('7');
    expect(form.get('version')).toBe('4');
    expect(form.get('galeria[1].id')).toBe('31');
    expect(form.get('galeria[1].quitar')).toBe('true');
    expect(form.get('galeria[5].orden')).toBe('6');
    expect(form.get('presentaciones[1].precio')).toBe('25');
    expect((form.get('tamanos[1].archivo') as File).name).toBe('cinco.png');
    request.flush(null);
  });
  it('conserva todos los tamaños y tres componentes del pack', () => {
    api
      .savePack({
        nombre: 'Verano',
        etiqueta: 'Día',
        descripcion: 'Prueba',
        descuento: 12,
        tamanos: [3, 5],
        mlPredeterminado: 5,
        productoIds: [1, 2, 3],
        ml: [5, 5, 5],
        cantidades: [1, 1, 1],
      })
      .subscribe();
    csrf();
    const request = http.expectOne('/api/admin/packs');
    expect(request.request.body.getAll('productoIds')).toEqual(['1', '2', '3']);
    expect(request.request.body.getAll('tamanos')).toEqual(['3', '5']);
    request.flush(null);
  });
  it('interpreta la fecha local de Java sin convertir medianoche al día anterior', () => {
    expect(displayDate('2026-03-01T00:00:00')).toBe('01/03/2026');
  });
  async function sale() {
    const f = TestBed.createComponent(RegisterSale);
    f.detectChanges();
    http.expectOne('/api/admin/pedidos/nuevo').flush({
      token: 'token-formulario',
      fechaPedido: '2026-01-05',
      productos: [
        {
          id: 17,
          nombre: 'Ejemplo',
          presentaciones: [
            { ml: 3, precio: 10, stock: 0 },
            { ml: 5, precio: 25.2, stock: 2 },
          ],
        },
      ],
      puntos: [],
    });
    await f.whenStable();
    f.detectChanges();
    const c = f.componentInstance;
    c.model.nombreCliente = 'Comprador de prueba';
    c.model.telefono = '900000000';
    c.pick(c.model.lineas[0], 17);
    return c;
  }
  it('suma unidades repetidas antes de validar el stock y excluye las agotadas', async () => {
    const c = await sale();
    const line = c.model.lineas[0];
    expect(line.ml).toBe(5);
    expect(c.available(line)).toHaveLength(1);
    c.model.lineas.push({ ...line, cantidad: 2 });
    expect(c.lineError(line)).toContain('Solo quedan 2');
    expect(c.subtotal).toBe(75.6);
  });
  it('bloquea la doble confirmación y conserva el token ante un fallo de stock', async () => {
    const c = await sale();
    const ask = vi.spyOn(c.modal, 'ask').mockResolvedValue(true);
    const form = document.createElement('form');
    const first = c.save(form);
    await c.save(form);
    await c.save(form);
    expect(ask).toHaveBeenCalledTimes(1);
    csrf();
    const req = http.expectOne('/api/admin/pedidos');
    expect(req.request.body.token).toBe('token-formulario');
    req.flush(
      { message: 'Stock insuficiente de Ejemplo de 5 ml.' },
      { status: 400, statusText: 'Bad Request' },
    );
    await first;
    expect(c.lineError(c.model.lineas[0])).toContain('Stock insuficiente');
    expect(c.busy()).toBe(false);
    expect(c.model.token).toBe('token-formulario');
  });
});
