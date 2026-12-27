import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, finalize, map, tap, throwError } from 'rxjs';
import { API_URL } from './api.config';
import {
  Perfume,
  ResumenCarrito,
  ResumenPack,
  VistaCarrito,
  VistaEntrega,
  EntregaFormulario,
} from './api.modelos';

// El servidor duplica un grupo completo al aumentar una de sus líneas.
export const ACCION = {
  sumar: 'aumentar',
  restar: 'disminuir',
  quitar: 'quitar',
  duplicar: 'aumentar',
} as const;
const VACIO: ResumenCarrito = {
  items: [],
  cantidad: 0,
  subtotal: 0,
  ahorro: 0,
  total: 0,
  gratis: false,
  falta: 149,
  porcentaje: 0,
};

/** Saca el mensaje de error que envía tu backend ({ message: '…' }) */
export const mensajeError = (e: HttpErrorResponse): string =>
  (e.error && typeof e.error === 'object' && 'message' in e.error ? String(e.error.message) : '') ||
  (e.status === 0 ? 'No hay conexión con el servidor.' : 'No se pudo completar la acción.');

@Injectable({ providedIn: 'root' })
export class CarritoService {
  private http = inject(HttpClient);
  private api = inject(API_URL);

  readonly resumen = signal<ResumenCarrito>(VACIO);
  readonly cargando = signal(false);
  readonly abierto = signal(false); // bolsa lateral
  readonly sugerencias = signal<Perfume[]>([]);
  readonly unidades = computed(() => this.resumen().cantidad);
  readonly vacio = computed(() => this.resumen().items.length === 0);

  readonly errorCarga = signal('');
  readonly ultimaLinea = signal('');
  private guardar = (r: ResumenCarrito) =>
    this.resumen.set({ ...VACIO, ...r, items: r.items ?? [] });

  private run(obs: Observable<ResumenCarrito>, marcarNueva = true): Observable<ResumenCarrito> {
    this.cargando.set(true);
    return obs.pipe(
      tap((r) => {
        const anteriores = this.resumen().items;
        const nueva = r.items.find(
          (i) => i.cantidad > (anteriores.find((a) => a.lineaId === i.lineaId)?.cantidad ?? 0),
        );
        if (marcarNueva && nueva) this.ultimaLinea.set(nueva.grupoPack || nueva.lineaId);
        this.errorCarga.set('');
        this.guardar(r);
      }),
      catchError((e: HttpErrorResponse) => throwError(() => new Error(mensajeError(e)))),
      finalize(() => this.cargando.set(false)),
    );
  }

  cargar() {
    this.errorCarga.set('');
    return this.run(
      this.http.get<VistaCarrito>(`${this.api}/carrito`).pipe(
        tap({
          // El controlador devuelve pares {producto, presentacion}.
          next: (r) =>
            this.sugerencias.set(
              (r.sugerencias ?? []).map((s: Perfume | { producto: Perfume }) =>
                'producto' in s ? s.producto : s,
              ),
            ),
          error: (e) => this.errorCarga.set(mensajeError(e)),
        }),
        map((r) => r.carrito),
      ),
      false,
    );
  }

  agregarProducto(productoId: number, ml: number, cantidad = 1) {
    return this.run(
      this.http.post<ResumenCarrito>(`${this.api}/carrito/productos`, { productoId, ml, cantidad }),
    );
  }

  agregarPromocion(packId: number, ml: number, cantidad = 1) {
    return this.run(
      this.http.post<ResumenCarrito>(`${this.api}/carrito/promociones`, { packId, ml, cantidad }),
    );
  }

  /** accion: el valor que acepte tu backend (sumar, restar, quitar, duplicar…) */
  editar(lineaId: string, accion: string) {
    return this.run(
      this.http.patch<ResumenCarrito>(`${this.api}/carrito/lineas/${encodeURIComponent(lineaId)}`, {
        accion,
      }),
    );
  }

  vaciar() {
    return this.run(this.http.delete<ResumenCarrito>(`${this.api}/carrito`));
  }

  /* Arma tu pack */
  verPack() {
    return this.http.get<ResumenPack>(`${this.api}/pack-personalizado`);
  }
  elegirEnPack(productoId: number, ml: number) {
    return this.http.post<ResumenPack>(`${this.api}/pack-personalizado`, { productoId, ml });
  }
  quitarDePack(productoId: number) {
    return this.http.delete<ResumenPack>(`${this.api}/pack-personalizado/${productoId}`);
  }
  packAlCarrito() {
    return this.run(this.http.post<ResumenCarrito>(`${this.api}/pack-personalizado/carrito`, {}));
  }

  /* Entrega */
  opcionesEntrega() {
    return this.http.get<VistaEntrega>(`${this.api}/carrito/entrega`).pipe(
      tap(({ carrito }) => {
        this.errorCarga.set('');
        this.guardar(carrito);
      }),
    );
  }
  confirmarEntrega(datos: EntregaFormulario) {
    return this.http.post<{ url: string }>(`${this.api}/carrito/entrega`, {
      datos,
      totalVisto: this.resumen().total,
    });
  }
}
