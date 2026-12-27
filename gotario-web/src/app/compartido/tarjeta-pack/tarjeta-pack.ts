import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TiendaService } from '../../core/tienda.service';
import { Pack } from '../../core/api.modelos';
import { MoneyPipe } from '../soles.pipe';
import { SizePicker } from '../selector-tamano/selector-tamano';
import { AutoCrop } from '../recorte-auto';
import { Purchase, variantes, inicialPack, descuento } from '../compra';

@Component({
  selector: 'app-pack-card',
  imports: [RouterLink, MoneyPipe, SizePicker, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tarjeta-pack.html',
  styleUrl: './tarjeta-pack.scss',
})
export class PackCard {
  readonly tienda = inject(TiendaService);
  readonly compra = new Purchase();
  readonly pack = input.required<Pack>();
  readonly ml = linkedSignal(() => inicialPack(this.pack()));
  readonly opciones = computed(() => variantes(this.pack()));
  readonly variante = computed(() => this.opciones().find((v) => v.ml === this.ml()));
  readonly porcentaje = computed(() => descuento(this.variante()));
  readonly frascos = computed(() =>
    this.pack()
      .detalles.slice(0, 3)
      .map((d) => ({
        src: this.tienda.imagen(d.producto.imagenId),
        nombre: d.producto.nombre,
      })),
  );
  private imagen = viewChild<ElementRef<HTMLImageElement>>('frasco');
  enviar(ahora: boolean) {
    this.compra.send('pack', this.pack().id, this.ml(), 1, this.imagen()?.nativeElement, ahora);
  }
}
