import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ML_DESTACADO } from '../../core/api.modelos';

@Component({
  selector: 'app-size-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './selector-tamano.html',
  styleUrl: './selector-tamano.scss',
})
export class SizePicker {
  readonly opciones = input.required<{ ml: number; stock: number }[]>();
  readonly ml = input.required<number>();
  readonly mlChange = output<number>();
  readonly bloqueado = input(false);
  readonly destacado = ML_DESTACADO;
}
