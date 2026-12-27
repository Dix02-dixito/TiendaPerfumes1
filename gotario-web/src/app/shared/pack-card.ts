
import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoService } from '../core/carrito.service';
import { FlyService } from '../core/fly.service';
import { TiendaService } from '../core/tienda.service';
import { ToastService } from '../core/toast.service';
import { Pack } from '../core/api.models';
import { Icon } from './icon';
import { MoneyPipe } from './money.pipe';
import { SizePicker } from './size-picker';

@Component({
  selector: 'app-pack-card',
  imports: [RouterLink, MoneyPipe, SizePicker, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="pk">
      <a class="ph" [routerLink]="['/promociones', pack().id]" [attr.aria-label]="'Ver ' + pack().nombre">
        <span class="pill">Pack -{{ pack().descuento }}%</span>
        <span class="trio">
          @for (f of frascos(); track $index) {
            <img [src]="f.src" [alt]="f.alt" loading="lazy" [class]="'b' + $index" #frasco>
          }
        </span>
      </a>
      <div class="body">
        @if (pack().etiqueta) { <span class="eyebrow">{{ pack().etiqueta }}</span> }
        <a class="name" [routerLink]="['/promociones', pack().id]">{{ pack().nombre }}</a>
        @if (variante(); as v) {
          <div class="price">@if (v.base > v.total) { <s>{{ v.base | money }}</s> }<b>{{ v.total | money }}</b></div>
        }
        <app-size-picker [opciones]="opciones()" [(ml)]="ml" />
        @if ((variante()?.stock ?? 0) > 0) {
          <button class="btn btn-ink btn-pill add" [disabled]="enviando()" (click)="agregar(false)"><app-icon name="plus" />Añadir al carrito</button>
          <button class="now" [disabled]="enviando()" (click)="agregar(true)">Comprar ahora →</button>
        } @else {
          <button class="btn btn-line btn-pill add" disabled>Agotado en {{ ml() }} ml</button>
        }
      </div>
    </article>`,
  styles: [`
    :host{display:block}
    .pk{display:flex;flex-direction:column;height:100%}
    .ph{position:relative;display:flex;align-items:flex-end;justify-content:center;aspect-ratio:1000/860;background:#F4F4F2;border-radius:22px;overflow:hidden;padding-bottom:9%}
    .pill{position:absolute;top:14px;left:14px;padding:6px 12px;border-radius:999px;background:#8A1C2C;color:#fff;font:600 11px/1 Inter,sans-serif;letter-spacing:.06em}
    .trio{display:flex;align-items:flex-end;justify-content:center;height:72%}
    .trio img{height:82%;width:auto;object-fit:contain;filter:drop-shadow(0 14px 14px rgba(0,0,0,.16));transition:transform .45s cubic-bezier(.2,.8,.2,1)}
    .trio .b1{height:100%;z-index:1;margin:0 -6%}
    .trio .b0{transform:rotate(-6deg)} .trio .b2{transform:rotate(6deg)}
    .ph:hover .b0{transform:rotate(-10deg) translateX(-8px)} .ph:hover .b2{transform:rotate(10deg) translateX(8px)}
    .body{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding-top:16px;flex:1}
    .name{font:500 26px/1.05 'Cormorant Garamond',Georgia,serif;text-decoration:none}
    .price{display:flex;gap:8px;align-items:baseline} .price s{font-size:13px;color:#6B6B6B} .price b{font-size:18px}
    app-size-picker ::ng-deep .sizes{justify-content:center}
    .add{margin-top:14px;min-width:220px} .add app-icon{width:15px;height:15px}
    .now{margin-top:8px;border:0;background:none;font:500 13px Inter,sans-serif;cursor:pointer;text-decoration:underline;text-underline-offset:3px}
  `],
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