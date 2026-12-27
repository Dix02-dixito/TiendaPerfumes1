import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TiendaService } from '../../core/tienda.service';
import { Perfume, mlInicial, presentacion } from '../../core/api.modelos';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';
import { SizePicker } from '../selector-tamano/selector-tamano';
import { AutoCrop } from '../recorte-auto';
import { ToastService } from '../../core/avisos.service';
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
  private avisos = inject(ToastService);
  readonly paraPack = input(false);
  readonly elegido = input<number>();
  readonly bloqueado = input(false);
  readonly seleccionar = output<number>();
  readonly retirar = output<void>();
  readonly ml = linkedSignal(() => this.elegido() ?? mlInicial(this.perfume()));
  readonly opciones = computed(() =>
    [...this.perfume().presentaciones].sort((a, b) => a.ml - b.ml),
  );
  readonly pres = computed(() => presentacion(this.perfume(), this.ml()));
  readonly src = computed(() => this.tienda.imagen(foto(this.perfume(), this.ml())));
  readonly agotado = computed(() => !this.opciones().some((o) => o.stock > 0));

  cambiar(ml: number) {
    if (!this.paraPack()) {
      this.ml.set(ml);
      return;
    }
    if (!presentacion(this.perfume(), ml)?.stock) {
      this.avisos.show('Agotado en ' + ml + ' ml.', 'err');
      return;
    }
    if (!this.elegido()) this.ml.set(ml);
    else if (ml !== this.elegido()) this.seleccionar.emit(ml);
  }

  alternar() {
    if (this.elegido()) this.retirar.emit();
    else if (this.pres()?.stock) this.seleccionar.emit(this.ml());
  }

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
