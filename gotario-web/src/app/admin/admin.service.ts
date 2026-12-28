import { inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { API_URL } from '../core/api.config';
import { MarcaDto } from '../core/api.modelos';
import {
  Session,
  ProductRow,
  ProductEdit,
  ProductInput,
  Showcase,
  Slots,
  NewArrivals,
  BannerData,
  PackRow,
  PackInput,
  Point,
  PointInput,
  Sale,
  SaleOptions,
  SaleInput,
  Filters,
  DashboardData,
} from './admin.modelos';

function append(
  body: FormData,
  key: string,
  value: string | number | boolean | File | null | undefined,
) {
  if (value != null) body.append(key, value instanceof File ? value : String(value));
}
function path(id?: number) {
  return id == null ? '' : '/' + id;
}
@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private sessionUrl = inject(API_URL) + '/sesion';
  private url = inject(API_URL) + '/admin';
  readonly user = signal<Session['user']>(null);
  session() {
    return this.http.get<Session>(this.sessionUrl).pipe(tap((r) => this.user.set(r.user)));
  }
  login(email: string, password: string) {
    return this.http
      .post<Session>(this.sessionUrl, { email, password })
      .pipe(tap((r) => this.user.set(r.user)));
  }
  logout() {
    return this.http.delete<void>(this.sessionUrl).pipe(tap(() => this.user.set(null)));
  }
  dashboard(filters: Filters) {
    return this.http.get<DashboardData>(this.url + '/dashboard', { params: { ...filters } });
  }
  products(q = '') {
    return this.http.get<ProductRow[]>(this.url + '/productos', { params: { q } });
  }
  product(id: number) {
    return this.http.get<ProductEdit>(this.url + '/productos/' + id);
  }
  saveProduct(p: ProductInput, id?: number) {
    const body = new FormData();
    for (const k of [
      'nombre',
      'publico',
      'ocasion',
      'notas',
      'descuento',
      'version',
      'foto',
    ] as const)
      append(body, k, p[k]);
    append(body, 'marca.id', p.marcaId);
    p.presentaciones.forEach((v, i) => {
      for (const k of ['precio', 'stock'] as const)
        append(body, 'presentaciones[' + i + '].' + k, v[k]);
    });
    // Spring valida los seis espacios, incluso los vacíos y los que se van a eliminar.
    append(body, 'editada', true);
    append(body, 'fotoInicial', p.fotos.fotoInicial);
    p.fotos.galeria.forEach((v, i) => {
      for (const k of ['id', 'orden', 'archivo', 'quitar'] as const)
        append(body, 'galeria[' + i + '].' + k, v[k]);
    });
    p.fotos.tamanos.forEach((v, i) => {
      for (const k of ['origen', 'archivo'] as const) append(body, 'tamanos[' + i + '].' + k, v[k]);
    });
    return this.http.post<void>(this.url + '/productos' + path(id), body);
  }
  status(resource: 'productos' | 'packs', id: number, version: number, activo: boolean) {
    return this.http.patch<void>(this.url + '/' + resource + '/' + id, { version, activo });
  }
  brands() {
    return this.http.get<MarcaDto[]>(this.url + '/marcas');
  }
  saveBrand(nombre: string, id?: number) {
    return this.http.post<void>(this.url + '/marcas' + path(id), { nombre });
  }
  showcase() {
    return this.http.get<Showcase>(this.url + '/escaparate');
  }
  saveOrder(productoIds: number[], version: number) {
    return this.http.put<void>(this.url + '/escaparate', {
      productoIds,
      posiciones: productoIds.map((_, i) => i + 1),
      version,
    });
  }
  highlights(productoIds: Slots, version: number) {
    return this.http.put<void>(this.url + '/escaparate/destacados', { productoIds, version });
  }
  arrivals() {
    return this.http.get<NewArrivals>(this.url + '/novedades');
  }
  saveArrivals(d: NewArrivals['edicion'], portada?: File, quitar = false) {
    const body = new FormData();
    ['primero', 'segundo', 'tercero', 'cuarto'].forEach((k, i) => append(body, k, d.seleccion[i]));
    for (const k of ['version', 'favorito', 'textoPortada'] as const) append(body, k, d[k]);
    append(body, 'portada', portada);
    append(body, 'quitar', quitar);
    return this.http.post<void>(this.url + '/novedades', body);
  }
  banner() {
    return this.http.get<BannerData>(this.url + '/banner');
  }
  saveBanner(b: BannerData['banner']) {
    const body = new FormData();
    append(body, 'cantidad', b.cantidad);
    append(body, 'version', b.version);
    b.paneles.forEach((p, i) => {
      for (const k of [
        'id',
        'orden',
        'productoId',
        'descripcion',
        'etiqueta',
        'titulo',
        'textoEnlace',
        'imagen',
        'imagenMovil',
        'quitarMovil',
      ] as const)
        append(body, 'paneles[' + i + '].' + k, p[k]);
    });
    return this.http.post<void>(this.url + '/banner', body);
  }
  packs() {
    return this.http.get<PackRow[]>(this.url + '/packs');
  }
  pack(id: number) {
    return this.http.get<PackRow>(this.url + '/packs/' + id);
  }
  savePack(p: PackInput, id?: number) {
    const body = new FormData();
    for (const k of [
      'nombre',
      'descripcion',
      'etiqueta',
      'descuento',
      'mlPredeterminado',
      'version',
    ] as const)
      append(body, k, p[k]);
    for (const k of ['productoIds', 'cantidades', 'ml', 'tamanos'] as const)
      p[k].forEach((v) => append(body, k, v));
    return this.http.post<void>(this.url + '/packs' + path(id), body);
  }
  points() {
    return this.http.get<Point[]>(this.url + '/puntos-entrega');
  }
  savePoint({ nombre, referencia, orden, activo, version }: PointInput, id?: number) {
    return this.http.post<Point>(this.url + '/puntos-entrega' + path(id), {
      nombre,
      referencia,
      orden,
      activo,
      version,
    });
  }
  orders() {
    return this.http.get<Sale[]>(this.url + '/pedidos');
  }
  order(id: number) {
    return this.http.get<Sale>(this.url + '/pedidos/' + id);
  }
  newOrder() {
    return this.http.get<SaleOptions>(this.url + '/pedidos/nuevo');
  }
  sale(body: SaleInput) {
    return this.http.post<{ id: number }>(this.url + '/pedidos', body);
  }
}
