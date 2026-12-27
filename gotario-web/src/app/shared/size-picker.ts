import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { ML_DESTACADO } from '../core/api.models';

@Component({
  selector: 'app-size-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sizes" role="radiogroup" aria-label="Tamaño del decant">
      @for (o of opciones(); track o.ml) {
        <button type="button" class="chip" role="radio"
                [class.on]="ml() === o.ml" [class.out]="o.stock <= 0" [attr.aria-checked]="ml() === o.ml"
                (click)="ml.set(o.ml)">
          @if (o.ml === destacado) { <em class="best-tag">Más vendido</em> }
          {{ o.ml }} ml
        </button>
      }
    </div>`,
  styles: [`em{font-style:normal}`],
})
export class SizePicker {
  readonly opciones = input.required<{ ml: number; stock: number }[]>();
  readonly ml = model.required<number>();
  readonly destacado = ML_DESTACADO;
}