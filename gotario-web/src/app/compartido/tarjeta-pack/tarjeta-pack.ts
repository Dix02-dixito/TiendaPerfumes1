
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoService } from '../../core/carrito.service';
import { FlyService } from '../../core/vuelo.service';
import { TiendaService } from '../../core/tienda.service';
import { ToastService } from '../../core/avisos.service';
import { Pack } from '../../core/api.modelos';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';
import { SizePicker } from '../selector-tamano/selector-tamano';

@Component({
  selector: 'app-pack-card',
  imports: [RouterLink, MoneyPipe, SizePicker, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tarjeta-pack.html',
  styleUrl: './tarjeta-pack.scss',
})
export class PackCard {
  private tienda = inject(TiendaService);
  private carrito = inject(CarritoService);
  private fly = inject(FlyService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private imgs = viewChild<ElementRef<HTMLImageElement>>('frasco');

  readonly pack = input.required<Pack>();
  readonly ml = linkedSignal(() => {
    const p = this.pack();
    return p.tamanos.includes(p.mlPredeterminado) ? p.mlPredeterminado : (p.desde?.ml ?? p.tamanos[0]);
  });
  readonly opciones = computed(() => [...this.pack().tamanos].sort((a, b) => a - b)
    .map(ml => ({ ml, stock: this.pack().variantes.find(v => v.ml === ml)?.stock ?? 0 })));
  readonly variante = computed(() => this.pack().variantes.find(v => v.ml === this.ml()));
  readonly frascos = computed(() => this.pack().detalles.slice(0, 3)
    .map(d => ({ src: this.tienda.imagen(d.producto.imagenId), alt: d.producto.nombre })));
  readonly enviando = signal(false);

  agregar(comprarYa: boolean) {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.carrito.agregarPromocion(this.pack().id, this.ml()).subscribe({
      next: () => {
        this.enviando.set(false);
        this.fly.volar(this.imgs()?.nativeElement).then(() => {
          if (comprarYa) {
            void this.router.navigate(['/entrega']);
          } else {
            this.carrito.abierto.set(true);
          }
        });
      },
      error: (e: Error) => { this.enviando.set(false); this.toast.show(e.message, 'err'); },
    });
  }
}
