import { inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ML_DESTACADO, Pack, VariantePack, Perfume, presentacion } from '../core/api.modelos';
import { CarritoService } from '../core/carrito.service';
import { ToastService } from '../core/avisos.service';
import { FlyService } from '../core/vuelo.service';

export function variantes(pack: Pack) {
  return [...pack.variantes].sort((a, b) => a.ml - b.ml);
}
export function inicialPack(pack: Pack) {
  const opciones = variantes(pack);
  return (
    opciones.find((v) => v.ml === ML_DESTACADO && v.stock > 0) ??
    opciones.find((v) => v.stock > 0) ??
    opciones.find((v) => v.ml === ML_DESTACADO) ??
    opciones[0]
  )?.ml;
}
export function descuento(v?: VariantePack) {
  return v?.base ? Math.round((100 * (v.base - v.total)) / v.base) : 0;
}
export function foto(p: Perfume, ml: number) {
  return presentacion(p, ml)?.imagenId ?? p.imagenId;
}

// Una instancia por tarjeta o ficha. La bolsa solo cambia tras la respuesta del servidor.
export class Purchase {
  private cart = inject(CarritoService);
  private fly = inject(FlyService);
  private router = inject(Router);
  private toast = inject(ToastService);
  readonly busy = signal(false);

  send(
    type: 'pack' | 'perfume',
    id: number,
    ml: number,
    amount: number,
    image: HTMLElement | undefined,
    buy: boolean,
    skipExisting = false,
  ) {
    if (this.busy()) return;
    if (this.cart.cargando()) {
      this.toast.show('Espera a que se actualice tu bolsa.');
      return;
    }
    if (
      buy &&
      skipExisting &&
      this.cart.resumen().items.some((i) => !i.grupoPack && i.productoId === id && i.ml === ml)
    ) {
      void this.router.navigate(['/entrega']);
      return;
    }
    this.busy.set(true);
    const request =
      type === 'pack'
        ? this.cart.agregarPromocion(id, ml, amount)
        : this.cart.agregarProducto(id, ml, amount);
    request.subscribe({
      next: async () => {
        await this.fly.volar(image);
        this.busy.set(false);
        if (buy) void this.router.navigate(['/entrega']);
        else this.cart.abierto.set(true);
      },
      error: (e: Error) => {
        this.busy.set(false);
        this.toast.show(e.message, 'err');
      },
    });
  }
}
