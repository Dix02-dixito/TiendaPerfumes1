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
import { Perfume, mlInicial, presentacion } from '../../core/api.modelos';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';
import { SizePicker } from '../selector-tamano/selector-tamano';
import { AutoCrop } from '../recorte-auto';
import { Purchase, foto } from '../compra';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, MoneyPipe, SizePicker, Icon, AutoCrop],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tarjeta-perfume.html',
  styleUrl: './tarjeta-perfume.scss',
})
export class ProductCard {
  readonly tienda = inject(TiendaService);
  readonly compra = new Purchase();
  readonly perfume = input.required<Perfume>();
  private imagen = viewChild<ElementRef<HTMLImageElement>>('foto');
  readonly ml = linkedSignal(() => mlInicial(this.perfume()));
  readonly opciones = computed(() =>
    [...this.perfume().presentaciones].sort((a, b) => a.ml - b.ml),
  );
  readonly pres = computed(() => presentacion(this.perfume(), this.ml()));
  readonly src = computed(() => this.tienda.imagen(foto(this.perfume(), this.ml())));
  readonly agotado = computed(() => !this.opciones().some((o) => o.stock > 0));
  enviar(ahora: boolean) {
    this.compra.send(
      'perfume',
      this.perfume().id,
      this.ml(),
      1,
      this.imagen()?.nativeElement,
      ahora,
      true,
    );
  }
}
