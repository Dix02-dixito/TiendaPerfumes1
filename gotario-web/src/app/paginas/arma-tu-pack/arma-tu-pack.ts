import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import {
  EMPTY,
  catchError,
  expand,
  firstValueFrom,
  forkJoin,
  map,
  of,
  reduce,
  switchMap,
} from 'rxjs';
import { FiltrosCatalogo, Perfume, ResumenPack, presentacion } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { CarritoService, mensajeError } from '../../core/carrito.service';
import { FlyService } from '../../core/vuelo.service';
import { ToastService } from '../../core/avisos.service';
import { ProductCard } from '../../compartido/tarjeta-perfume/tarjeta-perfume';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { Reveal } from '../../compartido/aparecer';
import { PackTray } from './bandeja-pack/bandeja-pack';

const clave = 'gotario.pack.v1';
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

@Component({
  selector: 'app-pack-builder',
  imports: [RouterLink, ProductCard, MoneyPipe, PackTray, Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './arma-tu-pack.html',
  styleUrl: './arma-tu-pack.scss',
})
export class PackBuilder {
  readonly tienda = inject(TiendaService);
  readonly carrito = inject(CarritoService);
  private vuelo = inject(FlyService);
  private avisos = inject(ToastService);
  private buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');
  private bandeja = viewChild(PackTray);
  readonly filtros = ['Todos', 'Hombre', 'Mujer', 'Verano', 'Invierno', 'Dulce', 'Amaderado'];
  readonly filtro = signal('Todos');
  readonly busqueda = signal('');
  readonly resumen = signal<ResumenPack | null>(null);
  readonly ocupado = signal(false);
  readonly error = signal(false);
  readonly errorFiltro = signal(false);
  private intento = signal(0);
  private todos = signal<Perfume[]>([]);
  private visibles = signal<Perfume[] | null>(null);
  readonly productos = computed(() => new Map(this.todos().map((p) => [p.id, p])));
  readonly seleccion = computed(
    () => new Map(this.resumen()?.items.map((i) => [i.productoId, i.ml])),
  );
  readonly resultados = computed(() => {
    const q = normalizar(this.busqueda());
    const lista = this.visibles();
    return q && lista
      ? lista.filter((p) => normalizar(p.nombre + ' ' + p.marca.nombre).includes(q))
      : lista;
  });
  readonly porcentaje = computed(() => this.tienda.config().descuentoPack);
  readonly mensaje = computed(() => {
    const r = this.resumen();
    if (!r) return '';
    if (r.items.some((i) => i.error)) return 'Revisa las presentaciones de tu pack';
    if (!r.faltantes)
      return this.porcentaje()
        ? 'Tienes el descuento máximo: ' + this.porcentaje() + '%'
        : 'Tu pack está listo';
    const objetivo = this.porcentaje()
      ? 'activar el ' + this.porcentaje() + '%'
      : 'completar tu pack';
    return (
      'Elige ' +
      r.faltantes +
      (r.faltantes === 1 ? ' perfume más para ' : ' perfumes más para ') +
      objetivo
    );
  });
  readonly etiqueta = computed(() => {
    const r = this.resumen();
    if (
      !r?.listo ||
      !this.porcentaje() ||
      r.items.every(
        (i) => (this.productos().get(i.productoId)?.descuento ?? 0) >= this.porcentaje(),
      )
    )
      return 'Ofertas individuales';
    return 'Pack ' + r.perfumes + ' perfumes ' + this.porcentaje() + '%';
  });

  constructor() {
    toObservable(
      computed(() => ({ filtro: this.filtro(), todos: this.todos(), intento: this.intento() })),
    )
      .pipe(
        switchMap(({ filtro, todos }) => {
          this.errorFiltro.set(false);
          this.visibles.set(null);
          if (filtro === 'Todos') return of(todos);
          const filtros: FiltrosCatalogo =
            filtro === 'Hombre' || filtro === 'Mujer' ? { seccion: filtro } : { estilo: filtro };
          return this.listar(filtros).pipe(
            catchError(() => {
              this.errorFiltro.set(true);
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((items) => this.visibles.set(items));
    void this.cargar();
  }

  // La API pagina de 12 en 12. La cuadrícula del armador muestra la lista continua.
  private listar(filtros: FiltrosCatalogo) {
    return this.tienda.productos(filtros).pipe(
      expand((r) =>
        r.pagina < r.paginas ? this.tienda.productos({ ...filtros, pagina: r.pagina + 1 }) : EMPTY,
      ),
      reduce((items, pagina) => {
        items.push(...pagina.items);
        return items;
      }, [] as Perfume[]),
      map((items) =>
        items.map((p) => ({
          ...p,
          presentaciones: [...p.presentaciones].sort((a, b) => a.ml - b.ml),
        })),
      ),
    );
  }

  async cargar() {
    this.error.set(false);
    this.resumen.set(null);
    try {
      const { productos, pack } = await firstValueFrom(
        forkJoin({
          productos: this.listar({}),
          pack: this.carrito.verPack(),
          config: this.tienda.cargarConfig(),
        }),
      );
      this.todos.set(productos);
      this.guardar(pack.items.length ? pack : await this.restaurar(pack));
    } catch {
      this.error.set(true);
    }
  }

  // La sesión de Java tiene prioridad. Solo se guardan identificadores y tamaños.
  private guardar(r: ResumenPack) {
    this.resumen.set(r);
    try {
      if (r.items.length)
        localStorage.setItem(clave, JSON.stringify(r.items.map((i) => [i.productoId, i.ml])));
      else localStorage.removeItem(clave);
    } catch {
      /* En modo privado la selección se conserva en la sesión. */
    }
  }

  private async restaurar(r: ResumenPack) {
    let copia: unknown;
    try {
      copia = JSON.parse(localStorage.getItem(clave) ?? '[]');
    } catch {
      return r;
    }
    if (!Array.isArray(copia)) return r;
    let omitido = false;
    for (const par of copia) {
      if (!Array.isArray(par)) continue;
      const [id, ml] = par;
      const p = this.productos().get(id);
      if (!p || !presentacion(p, ml)?.stock) {
        omitido = true;
        continue;
      }
      try {
        r = await firstValueFrom(this.carrito.elegirEnPack(id, ml));
      } catch (e) {
        if (!(e instanceof HttpErrorResponse) || ![400, 404, 409, 422].includes(e.status)) throw e;
        omitido = true;
      }
    }
    if (omitido)
      this.avisos.show('Algunas presentaciones guardadas ya no están disponibles.', 'err');
    return r;
  }

  enfocar() {
    const input = this.buscador()?.nativeElement;
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: 'center' });
  }
  limpiar() {
    this.busqueda.set('');
    this.filtro.set('Todos');
  }
  reintentarFiltro() {
    this.intento.update((i) => i + 1);
  }

  private async actualizar(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await accion();
    } catch (e) {
      this.avisos.show(
        e instanceof HttpErrorResponse
          ? mensajeError(e)
          : e instanceof Error
            ? e.message
            : 'No se pudo actualizar el pack.',
        'err',
      );
      try {
        this.guardar(await firstValueFrom(this.carrito.verPack()));
      } catch {
        this.error.set(true);
      }
    } finally {
      this.ocupado.set(false);
    }
  }

  elegir(id: number, ml: number) {
    const p = this.productos().get(id);
    const anterior = this.seleccion().get(id);
    if (anterior === ml) return;
    if (!p || !presentacion(p, ml)?.stock) {
      this.avisos.show('Agotado en ' + ml + ' ml.', 'err');
      return;
    }
    return this.actualizar(async () => {
      this.guardar(await firstValueFrom(this.carrito.elegirEnPack(id, ml)));
      if (anterior) this.avisos.show('Cambiamos ' + p.nombre + ' a ' + ml + ' ml');
    });
  }

  quitar(id: number) {
    return this.actualizar(async () =>
      this.guardar(await firstValueFrom(this.carrito.quitarDePack(id))),
    );
  }

  vaciar() {
    const items = this.resumen()?.items;
    if (!items?.length || this.ocupado() || !confirm('¿Quieres vaciar la selección de tu pack?'))
      return;
    return this.actualizar(async () => {
      // Cada DELETE devuelve la selección vigente de la misma sesión.
      for (const item of items)
        this.guardar(await firstValueFrom(this.carrito.quitarDePack(item.productoId)));
    });
  }

  agregar(origen?: HTMLElement) {
    if (!this.resumen()?.listo || this.carrito.cargando()) return;
    return this.actualizar(async () => {
      await firstValueFrom(this.carrito.packAlCarrito());
      const foto = this.bandeja()?.fotos().at(0)?.nativeElement;
      const vuelo = this.vuelo.volar(foto, origen);
      try {
        localStorage.removeItem(clave);
      } catch {
        /* La sesión ya se vació. */
      }
      const consulta = firstValueFrom(this.carrito.verPack()).then(
        (r) => this.guardar(r),
        () => this.error.set(true),
      );
      await vuelo;
      this.carrito.abierto.set(true);
      await consulta;
    });
  }
}
