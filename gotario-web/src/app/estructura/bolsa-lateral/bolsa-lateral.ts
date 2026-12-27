import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ACCION, CarritoService } from '../../core/carrito.service';
import { CarritoItem } from '../../core/api.modelos';
import { TiendaService } from '../../core/tienda.service';
import { ToastService } from '../../core/avisos.service';
import { FreeShipRoad } from '../../compartido/progreso-envio-gratis/progreso-envio-gratis';
import { Icon } from '../../compartido/icono/icono';
import { MoneyPipe } from '../../compartido/soles.pipe';

interface Fila { clave: string; esPack: boolean; titulo: string; sub: string; imgs: string[]; cantidad: number;
  base: number; total: number; lineaId: string; lineas: CarritoItem[]; link: unknown[]; }

@Component({
  selector: 'app-cart-drawer',
  imports: [RouterLink, Icon, MoneyPipe, FreeShipRoad],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cerrar()' },
  templateUrl: './bolsa-lateral.html',
  styleUrl: './bolsa-lateral.scss',
})
export class CartDrawer {
  readonly carrito = inject(CarritoService);
  private tienda = inject(TiendaService);
  private toast = inject(ToastService);
  private router = inject(Router);
  readonly A = ACCION;
  readonly r = this.carrito.resumen;

  readonly filas = computed<Fila[]>(() => {
    const out: Fila[] = [];
    const packs = new Map<string, Fila>();
    for (const it of this.r().items) {
      const img = this.tienda.imagen(it.imagenId);
      if (it.grupoPack) {
        let f = packs.get(it.grupoPack);
        if (!f) {
          f = { clave: it.grupoPack, esPack: true, titulo: it.nombrePack ?? 'Pack', imgs: [], cantidad: 1, base: 0, total: 0,
            sub: it.packPersonalizado ? 'Arma tu pack' : `Pack · ${it.varianteMl ?? it.ml} ml`,
            lineaId: it.lineaId, lineas: [],
            link: it.packPersonalizado ? ['/arma-tu-pack'] : ['/promociones', it.packId] };
          packs.set(it.grupoPack, f); out.push(f);
        }
        f.lineas.push(it);
        if (img && f.imgs.length < 3) f.imgs.push(img);
        f.base += it.precioBase * it.cantidad; f.total += it.subtotal;
      } else {
        out.push({ clave: it.lineaId, esPack: false, titulo: it.nombre, sub: `${it.ml} ml`, imgs: img ? [img] : [],
          cantidad: it.cantidad, base: it.precioBase * it.cantidad, total: it.subtotal, lineaId: it.lineaId,
          lineas: [it], link: ['/perfume', it.productoId] });
      }
    }
    return out;
  });

  cerrar() { this.carrito.abierto.set(false); }
  ir(path: string) { this.cerrar(); this.router.navigate([path]); }
  accion(lineaId: string, accion: string) {
    this.carrito.editar(lineaId, accion).subscribe({ error: (e: Error) => this.toast.show(e.message, 'err') });
  }
}
