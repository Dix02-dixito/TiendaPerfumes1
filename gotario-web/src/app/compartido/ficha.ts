import { computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, Observable, Subject, catchError, startWith, switchMap, tap } from 'rxjs';
import { CarritoService } from '../core/carrito.service';

// Cancela la consulta anterior si se abre una recomendación en la misma ruta.
export function ficha<T>(obtener: (id: number) => Observable<T>) {
  const datos = signal<T | null>(null);
  const estado = signal<'cargando' | 'listo' | 'retirado' | 'error'>('cargando');
  const recargar = new Subject<void>();
  inject(ActivatedRoute)
    .paramMap.pipe(
      switchMap((params) =>
        recargar.pipe(
          startWith(null),
          switchMap(() => {
            datos.set(null);
            const id = Number(params.get('id'));
            if (!Number.isSafeInteger(id) || id < 1) {
              estado.set('retirado');
              return EMPTY;
            }
            estado.set('cargando');
            return obtener(id).pipe(
              tap((d) => {
                datos.set(d);
                estado.set('listo');
              }),
              catchError((e) => {
                estado.set(e.status === 404 || e.status === 410 ? 'retirado' : 'error');
                return EMPTY;
              }),
            );
          }),
        ),
      ),
      takeUntilDestroyed(),
    )
    .subscribe();
  return { datos, estado, reintentar: () => recargar.next() };
}

export function stockDisponible() {
  const carrito = inject(CarritoService);
  const reservados = computed(() => {
    const mapa = new Map<string, number>();
    for (const i of carrito.resumen().items) {
      const key = i.productoId + ':' + i.ml;
      mapa.set(key, (mapa.get(key) ?? 0) + i.cantidad);
    }
    return mapa;
  });
  return (id: number, ml: number, stock: number) =>
    Math.max(0, stock - (reservados().get(id + ':' + ml) ?? 0));
}
