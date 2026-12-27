import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartLines } from '../../compartido/lineas-bolsa/lineas-bolsa';
import { CarritoService } from '../../core/carrito.service';
import { Perfume, mlInicial, presentacion } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { ToastService } from '../../core/avisos.service';
import { FreeShipRoad } from '../../compartido/progreso-envio-gratis/progreso-envio-gratis';
import { Icon } from '../../compartido/icono/icono';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { AutoCrop } from '../../compartido/recorte-auto';
import { Purchase } from '../../compartido/compra';

@Component({
  selector: 'app-cart-drawer',
  imports: [NgTemplateOutlet, RouterLink, Icon, MoneyPipe, FreeShipRoad, AutoCrop, CartLines],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cerrar()' },
  templateUrl: './bolsa-lateral.html',
  styleUrl: './bolsa-lateral.scss',
})
export class CartDrawer {
  readonly carrito = inject(CarritoService);
  readonly tienda = inject(TiendaService);
  private toast = inject(ToastService);
  private router = inject(Router);
  readonly compra = new Purchase();

  readonly r = this.carrito.resumen;
  private respaldo = signal<Perfume[]>([]);
  readonly visible = this.carrito.abierto;
  private panel = viewChild<ElementRef<HTMLElement>>('panel');

  private lineas = viewChild(CartLines);
  readonly bloqueado = computed(() => this.lineas()?.bloqueado() ?? true);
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
      const antes = document.activeElement;
      const overflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      onCleanup(() => {
        document.body.style.overflow = overflow;
        if (antes instanceof HTMLElement) antes.focus({ preventScroll: true });
      });
      untracked(() => {
        if (!this.carrito.cargando()) this.cargar();
      });
    });
    effect(() => {
      const el = this.panel()?.nativeElement;
      if (el) el.focus({ preventScroll: true });
    });
    effect((onCleanup) => {
      if (!this.visible()) return;
      const alternativas = this.tienda
        .productos()
        .subscribe({ next: (r) => this.respaldo.set(r.items), error: () => {} });
      onCleanup(() => alternativas.unsubscribe());
    });
  }
  cargar() {
    this.carrito.cargar().subscribe({ error: () => {} });
  }
  reintentar() {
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
  vaciar() {
    if (confirm('¿Quieres vaciar tu bolsa?'))
      this.carrito.vaciar().subscribe({ error: (e: Error) => this.toast.show(e.message, 'err') });
  }
}
