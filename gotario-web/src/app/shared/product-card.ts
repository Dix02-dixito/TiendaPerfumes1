import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CarritoService } from '../core/carrito.service';
import { FlyService } from '../core/fly.service';
import { TiendaService } from '../core/tienda.service';
import { ToastService } from '../core/toast.service';
import { Perfume, mlInicial, presentacion } from '../core/api.models';
import { Icon } from './icon';
import { MoneyPipe } from './money.pipe';
import { SizePicker } from './size-picker';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, MoneyPipe, SizePicker, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card">
      <a class="ph" [routerLink]="['/perfume', perfume().id]" [attr.aria-label]="'Ver ' + perfume().nombre">
        <img #foto [src]="tienda.imagen(perfume().imagenId)" [alt]="perfume().marca.nombre + ' ' + perfume().nombre"
             loading="lazy" [class.agotado]="!perfume().conStock">
        @if (perfume().descuento) { <span class="tag tag-acc pin">-{{ perfume().descuento }}%</span> }
      </a>
      <div class="body">
        <span class="brand">{{ perfume().marca.nombre }}</span>
        <a class="name" [routerLink]="['/perfume', perfume().id]" [title]="perfume().nombre">{{ perfume().nombre }}</a>
        <div class="price">
          @if (pres(); as p) {
            @if (p.precioFinal < p.precio) { <span class="now off">{{ p.precioFinal | money }}</span><s>{{ p.precio | money }}</s> }
            @else { <span class="now">{{ p.precio | money }}</span> }
          }
        </div>
        <app-size-picker [opciones]="opciones()" [(ml)]="ml" />
        <div class="buy">
          @if (hayStock()) {
            <button type="button" class="btn btn-line btn-sm btn-block btn-pill" [disabled]="enviando()" (click)="agregar()">
              <app-icon name="bag" /><span class="only-d">Agregar al carrito</span><span class="only-m">Agregar</span>
            </button>
            <button type="button" class="btn btn-ink btn-sm btn-block btn-pill" [disabled]="enviando()" (click)="comprar()">Comprar ahora</button>
          } @else {
            <button type="button" class="btn btn-line btn-sm btn-block btn-pill" disabled>Agotado en {{ ml() }} ml</button>
          }
        </div>
      </div>
    </article>`,
  styles: [`
    :host{display:block}
    .card{display:flex;flex-direction:column;height:100%}
    .ph{position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:1;background:#F4F4F2;border-radius:16px;overflow:hidden}
    .ph img{max-width:62%;max-height:76%;object-fit:contain;filter:drop-shadow(0 14px 16px rgba(0,0,0,.16));transition:transform .4s cubic-bezier(.2,.8,.2,1)}
    .ph:hover img{transform:translateY(-6px)}
    .ph img.agotado{opacity:.45;filter:grayscale(1)}
    .pin{position:absolute;top:12px;left:12px}
    .body{display:flex;flex-direction:column;flex:1;gap:3px;padding-top:12px}
    .brand{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#6B6B6B}
    .name{font:500 22px/1.1 'Cormorant Garamond',Georgia,serif;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .price{display:flex;align-items:baseline;gap:8px;min-height:22px}
    .now{font-weight:600;font-size:16px} .now.off{color:#8A1C2C} s{font-size:12px;color:#6B6B6B}
    app-size-picker{margin-top:6px}
    .buy{display:flex;flex-direction:column;gap:6px;margin-top:auto;padding-top:12px}
    .buy app-icon{width:15px;height:15px}
    @media(max-width:520px){.name{font-size:18px}.btn-sm{font-size:10px;letter-spacing:.06em;padding:10px 6px}}
  `],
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