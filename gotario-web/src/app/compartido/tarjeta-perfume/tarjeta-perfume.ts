import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoService } from '../../core/carrito.service';
import { FlyService } from '../../core/vuelo.service';
import { TiendaService } from '../../core/tienda.service';
import { ToastService } from '../../core/avisos.service';
import { Perfume, mlInicial, presentacion } from '../../core/api.modelos';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';
import { SizePicker } from '../selector-tamano/selector-tamano';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, MoneyPipe, SizePicker, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tarjeta-perfume.html',
  styleUrl: './tarjeta-perfume.scss',
})
export class ProductCard {
  readonly tienda = inject(TiendaService);
  private carrito = inject(CarritoService);
  private fly = inject(FlyService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private foto = viewChild<ElementRef<HTMLImageElement>>('foto');

  readonly perfume = input.required<Perfume>();
  /** 5 ml por defecto; si cambia el perfume, vuelve a calcularse */
  readonly ml = linkedSignal(() => mlInicial(this.perfume()));
  readonly opciones = computed(() => [...this.perfume().presentaciones].sort((a, b) => a.ml - b.ml));
  readonly pres = computed(() => presentacion(this.perfume(), this.ml()));
  readonly hayStock = computed(() => (this.pres()?.stock ?? 0) > 0);
  readonly enviando = signal(false);

  agregar() { this.enviar(() => this.carrito.abierto.set(true)); }
  comprar() { this.enviar(() => this.router.navigate(['/entrega'])); }

  private enviar(despues: () => void) {
    if (this.enviando()) return;
    this.enviando.set(true);
    this.carrito.agregarProducto(this.perfume().id, this.ml()).subscribe({
      next: () => { this.enviando.set(false); this.fly.volar(this.foto()?.nativeElement).then(despues); },
      error: (e: Error) => { this.enviando.set(false); this.toast.show(e.message, 'err'); },
    });
  }
}
