import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icon } from '../icono/icono';
import { MoneyPipe } from '../soles.pipe';

@Component({
  selector: 'app-free-ship-road',
  imports: [Icon, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './progreso-envio-gratis.html',
  styleUrl: './progreso-envio-gratis.scss',
})
export class FreeShipRoad {
  readonly porcentaje = input.required<number>();
  readonly falta = input.required<number>();
  readonly gratis = input.required<boolean>();
  readonly pct = computed(() => Math.max(0, Math.min(100, this.porcentaje())));
  readonly pos = computed(() => Math.min(this.pct(), 92)); // se detiene justo antes del regalo
}
