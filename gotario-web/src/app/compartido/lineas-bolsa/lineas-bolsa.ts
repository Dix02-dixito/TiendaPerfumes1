import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ACCION, CarritoService } from '../../core/carrito.service';
import { CarritoItem, Perfume, presentacion } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { ToastService } from '../../core/avisos.service';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';
import { AutoCrop } from '../recorte-auto';
import { agruparBolsa } from '../agrupar-bolsa';

@Component({
  selector: 'app-cart-lines',
  imports: [RouterLink, Icon, MoneyPipe, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './lineas-bolsa.html',
  styleUrl: './lineas-bolsa.scss',
})
export class CartLines {
  readonly lateral = input(false);
  readonly carrito = inject(CarritoService);
  readonly tienda = inject(TiendaService);
  private toast = inject(ToastService);
  readonly A = ACCION;
  readonly r = this.carrito.resumen;
  private perfumes = signal(new Map<number, Perfume | null | undefined>());
  private intento = signal(0);
  readonly validando = signal(true);
  readonly error = signal(false);
  readonly filas = computed(() => {
    const totales = new Map<string, number>();
    const clave = (it: CarritoItem) => it.productoId + ':' + it.ml;
    for (const i of this.r().items)
      totales.set(clave(i), (totales.get(clave(i)) ?? 0) + i.cantidad);
    return agruparBolsa(this.r().items).map((grupo) => {
      const { item, pack, lineas, total, ahorro } = grupo;
      const base = total + ahorro;
      const marca = this.perfumes().get(item.productoId!)?.marca.nombre;
      const aviso = lineas
        .map((i) => {
          const p = this.perfumes().get(i.productoId!);
          if (p === undefined) return '';
          const stock = p ? (presentacion(p, i.ml)?.stock ?? 0) : 0;
          return stock < totales.get(clave(i))!
            ? (pack ? i.nombre + ': ' : '') + (stock ? 'Solo quedan ' + stock : 'Agotado')
            : '';
        })
        .filter(Boolean)
        .join(' · ');
      return {
        ...grupo,
        base,
        aviso,
        sub: pack
          ? item.packPersonalizado
            ? 'Arma tu pack'
            : 'Promoción ' + item.descuento + '%'
          : (marca ? marca + ' · ' : '') + 'Decant ' + item.ml + ' ml',
        link: !pack
          ? ['/perfume', item.productoId]
          : item.packPersonalizado
            ? ['/arma-tu-pack']
            : ['/promociones', item.packId],
      };
    });
  });
  readonly problema = computed(() => this.filas().some((f) => !!f.aviso));
  readonly bloqueado = computed(
    () =>
      this.carrito.cargando() ||
      this.problema() ||
      this.error() ||
      !!this.carrito.errorCarga() ||
      this.validando(),
  );

  constructor() {
    effect((onCleanup) => {
      this.intento();
      const ids = [...new Set(this.r().items.flatMap((i) => (i.productoId ? [i.productoId] : [])))];
      this.validando.set(true);
      this.error.set(false);
      const datos = ids.map((id) =>
        this.tienda.producto(id).pipe(
          map((d) => d.producto),
          catchError((e) => {
            if (e.status !== 404) {
              this.error.set(true);
              return of(undefined);
            }
            return of(null);
          }),
        ),
      );
      const sub = (datos.length ? forkJoin(datos) : of([])).subscribe((lista) => {
        this.perfumes.set(new Map(ids.map((id, i) => [id, lista[i]])));
        this.validando.set(false);
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  reintentar() {
    this.intento.update((n) => n + 1);
  }
  cerrar() {
    if (this.carrito.abierto()) {
      this.carrito.abierto.set(false);
      this.carrito.ultimaLinea.set('');
    }
  }
  accion(id: string, accion: string) {
    this.carrito.editar(id, accion).subscribe({
      error: (e: Error) => {
        const item = this.r().items.find((i) => i.lineaId === id);
        const p = item?.productoId ? this.perfumes().get(item.productoId) : null;
        const stock = item && p ? presentacion(p, item.ml)?.stock : undefined;
        const agotado =
          accion === ACCION.sumar &&
          item &&
          !item.grupoPack &&
          stock !== undefined &&
          item.cantidad >= stock;
        this.toast.show(agotado ? 'Solo quedan ' + stock : e.message, 'err');
        this.intento.update((n) => n + 1);
      },
    });
  }
}
