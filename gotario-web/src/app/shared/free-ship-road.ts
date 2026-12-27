import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Icon } from './icon';
import { MoneyPipe } from './money.pipe';

@Component({
  selector: 'app-free-ship-road',
  imports: [Icon, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="road" [class.done]="gratis()">
      <p class="msg">
        @if (gratis()) { ¡Listo! Tienes <b>envío gratis</b> en Lima }
        @else { Te faltan <b>{{ falta() | money }}</b> para el envío gratis }
      </p>
      <div class="track" role="progressbar" [attr.aria-valuenow]="pct()" aria-valuemin="0" aria-valuemax="100">
        <div class="fill" [style.width.%]="pct()"></div>
        <span class="cart" [style.left.%]="pos()"><app-icon name="cart" /></span>
        <span class="gift"><app-icon name="gift" /></span>
      </div>
    </div>`,
  styles: [`
    .road{padding:14px 0 6px}
    .msg{margin:0 0 16px;font-size:13px;text-align:center} b{font-weight:600}
    .track{position:relative;height:4px;margin:0 24px 0 4px;background:repeating-linear-gradient(90deg,#E3E3E0 0 8px,transparent 8px 14px);border-radius:4px}
    .fill{position:absolute;inset:0 auto 0 0;background:#111;border-radius:4px;transition:width .7s cubic-bezier(.3,.9,.3,1)}
    .cart{position:absolute;top:-24px;transform:translateX(-50%);transition:left .7s cubic-bezier(.3,.9,.3,1)}
    .gift{position:absolute;right:-24px;top:-14px;width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:#F4F4F2;color:#6B6B6B;transition:all .4s}
    .done .gift{background:#8A1C2C;color:#fff;transform:scale(1.12);box-shadow:0 0 0 6px rgba(138,28,44,.14)}
    @media(prefers-reduced-motion:reduce){.fill,.cart{transition:none}}
  `],
})
export class FreeShipRoad {
  readonly porcentaje = input.required<number>();
  readonly falta = input.required<number>();
  readonly gratis = input.required<boolean>();
  readonly pct = computed(() => Math.max(0, Math.min(100, this.porcentaje())));
  readonly pos = computed(() => Math.min(this.pct(), 92)); // se detiene justo antes del regalo
}