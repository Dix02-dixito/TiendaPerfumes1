import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ACCION, CarritoService } from '../../core/carrito.service';
import { CarritoItem, Perfume, mlInicial, presentacion } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { ToastService } from '../../core/avisos.service';
import { FreeShipRoad } from '../../compartido/progreso-envio-gratis/progreso-envio-gratis';
import { Icon } from '../../compartido/icono/icono';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { AutoCrop } from '../../compartido/recorte-auto';
import { Purchase } from '../../compartido/compra';

@Component({
  selector: 'app-cart-drawer',
  imports: [NgTemplateOutlet, RouterLink, Icon, MoneyPipe, FreeShipRoad, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cerrar()' },
  templateUrl: './bolsa-lateral.html',
  styleUrl: './bolsa-lateral.scss',
})
export class CartDrawer {
  readonly completa = input(false);
  readonly carrito = inject(CarritoService);
  readonly tienda = inject(TiendaService);
  private toast = inject(ToastService);
  private router = inject(Router);
  readonly compra = new Purchase();
  readonly A = ACCION;
  readonly r = this.carrito.resumen;
  private perfumes = signal(new Map<number, Perfume | null>());
  private respaldo = signal<Perfume[]>([]);
  private intento = signal(0);
  readonly validando = signal(false);
  readonly error = signal(false);
  readonly visible = computed(() =>
    this.completa() ? !this.carrito.abierto() : this.carrito.abierto(),
  );
  private panel = viewChild<ElementRef<HTMLElement>>('panel');

  readonly filas = computed(() => {
    const grupos = new Map<string, CarritoItem[]>();
    const totales = new Map<string, number>();
    const clave = (it: CarritoItem) => it.productoId + ':' + it.ml;
    for (const i of this.r().items) {
      const k = i.grupoPack || i.lineaId;
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k)!.push(i);
      totales.set(clave(i), (totales.get(clave(i)) ?? 0) + i.cantidad);
    }
    return Array.from(grupos, ([id, lineas]) => {
      const item = lineas[0],
        pack = !!item.grupoPack;
      const total = lineas.reduce((s, i) => s + i.subtotal, 0);
      const base = lineas.reduce((s, i) => s + i.subtotal + i.ahorro, 0);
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
        id,
        item,
        pack,
        lineas,
        total,
        base,
        aviso,
        nombre: pack ? item.nombrePack || 'Pack personalizado' : item.nombre,
        sub: pack
          ? item.packPersonalizado
            ? 'Arma tu pack'
            : 'Promoción ' + (base ? Math.round(((base - total) * 100) / base) : 0) + '%'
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
  readonly sugeridas = computed(() => {
    const ids = new Set(this.r().items.map((i) => i.productoId));
    const opciones = this.carrito.vacio()
      ? this.respaldo()
      : [...this.carrito.sugerencias(), ...this.respaldo()];
    return opciones
      .flatMap((p) => {
        const v = presentacion(p, mlInicial(p));
        if (!v?.stock || ids.has(p.id)) return [];
        ids.add(p.id);
        return [{ p, v }];
      })
      .slice(0, this.carrito.vacio() ? 3 : 2);
  });
  constructor() {
    afterRenderEffect(() => {
      const panel = this.panel()?.nativeElement;
      if (panel && this.carrito.ultimaLinea())
        panel
          .querySelector('[data-nueva]')
          ?.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
    });
    effect((onCleanup) => {
      if (!this.visible()) return;
      if (!this.completa()) {
        const antes = document.activeElement;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        onCleanup(() => {
          document.body.style.overflow = overflow;
          if (antes instanceof HTMLElement) antes.focus({ preventScroll: true });
        });
      }
      untracked(() => {
        if (!this.carrito.cargando()) this.cargar();
      });
    });
    effect(() => {
      const el = this.panel()?.nativeElement;
      if (el && !this.completa()) el.focus({ preventScroll: true });
    });
    effect((onCleanup) => {
      if (!this.visible()) return;
      const alternativas = this.tienda
        .productos()
        .subscribe({ next: (r) => this.respaldo.set(r.items), error: () => {} });
      onCleanup(() => alternativas.unsubscribe());
    });
    effect((onCleanup) => {
      if (!this.visible()) return;
      this.intento();
      const ids = [...new Set(this.r().items.flatMap((i) => (i.productoId ? [i.productoId] : [])))];
      this.validando.set(true);
      this.error.set(false);
      const datos = ids.map((id) =>
        this.tienda.producto(id).pipe(
          map((d) => d.producto),
          catchError((e) => {
            if (e.status !== 404) this.error.set(true);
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
  cargar() {
    this.carrito.cargar().subscribe({ error: () => {} });
  }
  reintentar() {
    this.intento.update((n) => n + 1);
    this.cargar();
  }
  cerrar() {
    if (this.carrito.abierto()) {
      this.carrito.abierto.set(false);
      this.carrito.ultimaLinea.set('');
    }
  }
  ir(path: string) {
    this.cerrar();
    void this.router.navigate([path]);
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
  vaciar() {
    if (confirm('¿Quieres vaciar tu bolsa?'))
      this.carrito.vaciar().subscribe({ error: (e: Error) => this.toast.show(e.message, 'err') });
  }
}
