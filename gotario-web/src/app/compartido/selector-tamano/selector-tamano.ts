import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { ML_DESTACADO } from '../../core/api.modelos';

@Component({
  selector: 'app-size-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './selector-tamano.html',
  styleUrl: './selector-tamano.scss',
})
export class SizePicker {
  readonly opciones = input.required<{ ml: number; stock: number }[]>();
  readonly ml = model.required<number>();
  readonly destacado = ML_DESTACADO;
}
