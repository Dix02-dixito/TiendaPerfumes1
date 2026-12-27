import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoService } from '../../core/carrito.service';
import { ToastService } from '../../core/avisos.service';
import { TiendaService } from '../../core/tienda.service';
import { Perfume } from '../../core/api.modelos';
import { CartLines } from '../../compartido/lineas-bolsa/lineas-bolsa';
import { FreeShipRoad } from '../../compartido/progreso-envio-gratis/progreso-envio-gratis';
import { ProductCard } from '../../compartido/tarjeta-perfume/tarjeta-perfume';
import { MoneyPipe } from '../../compartido/soles.pipe';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-cart-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CartLines, FreeShipRoad, ProductCard, MoneyPipe],
  templateUrl: './bolsa.html',
  styleUrl: './bolsa.scss',
})
export class CartPage {
  readonly carrito = inject(CarritoService);
  readonly tienda = inject(TiendaService);
  readonly r = this.carrito.resumen;
  private router = inject(Router);
  private avisos = inject(ToastService);
  private lineas = viewChild(CartLines);
  readonly bloqueado = computed(() => this.lineas()?.bloqueado() ?? true);
  readonly sugerencias = signal<Perfume[] | null>(null);
  readonly errorSugerencias = signal(false);
  readonly intento = signal(0);

  constructor() {
    // Al recargar la página App ya está recuperando la sesión.
    if (!this.carrito.cargando()) this.cargar();
    effect((onCleanup) => {
      this.intento();
      const ids = new Set(this.r().items.map((i) => i.productoId));
      const opciones: Perfume[] = [];
      if (untracked(this.sugerencias)?.some((p) => ids.has(p.id))) this.sugerencias.set(null);
      const agregar = (lista: Perfume[]) => {
        for (const p of lista) {
          if (opciones.length === 4) break;
          if (ids.has(p.id) || !p.presentaciones.some((v) => v.stock > 0)) continue;
          ids.add(p.id);
          opciones.push(p);
        }
      };
      this.errorSugerencias.set(false);
      const sub = new Subscription();
      onCleanup(() => sub.unsubscribe());
      const completar = (pagina: number) => {
        sub.add(
          this.tienda.productos({ pagina }).subscribe({
            next: (r) => {
              agregar(r.items);
              if (opciones.length < 4 && r.pagina < r.paginas) completar(r.pagina + 1);
              else this.sugerencias.set(opciones);
            },
            error: () => {
              this.errorSugerencias.set(true);
              this.sugerencias.set(opciones);
            },
          }),
        );
      };
      agregar(this.carrito.sugerencias());
      if (opciones.length < 4) completar(1);
      else this.sugerencias.set(opciones);
    });
  }
  cargar() {
    this.carrito.cargar().subscribe({ error: () => {} });
  }
  elegir() {
    if (!this.bloqueado()) void this.router.navigate(['/entrega']);
  }
  vaciar() {
    if (confirm('¿Quieres vaciar tu bolsa?'))
      this.carrito.vaciar().subscribe({ error: (e: Error) => this.avisos.show(e.message, 'err') });
  }
}
