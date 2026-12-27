import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BannerPanel, ML_DESTACADO } from '../core/api.models';
import { CarritoService } from '../core/carrito.service';
import { FlyService } from '../core/fly.service';
import { TiendaService } from '../core/tienda.service';
import { ToastService } from '../core/toast.service';

const limitar = (n: number) => Math.max(-1, Math.min(1, n));

@Component({
  selector: 'app-hero',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="hero" (pointermove)="mover($event)" (pointerleave)="centrar()"
             [style.--px]="px()" [style.--py]="py()">
      <!-- @for con un solo elemento: reinicia la animación de entrada al cambiar de panel -->
      @for (b of [actual()]; track b.id) {
        <h1 class="word" [style.font-size.vw]="tamano()">{{ b.titulo }}</h1>
        <img class="ruinas" src="img/banner-ruinas.png" alt="" aria-hidden="true" (error)="$any($event.target).hidden = true">
        <picture class="frasco">
          @if (b.imagenMovilId) { <source media="(max-width: 759px)" [srcset]="tienda.imagen(b.imagenMovilId)"> }
          <img #frasco [src]="tienda.imagen(b.imagenId)" [alt]="b.descripcion || b.titulo">
        </picture>

        <div class="info wrap">
          @if (b.etiqueta) { <p class="eyebrow">{{ b.etiqueta }}</p> }
          @if (b.productoId && b.productoActivo) {
            <div class="acts">
              <a class="btn btn-ink btn-pill" [routerLink]="['/perfume', b.productoId]">{{ b.textoEnlace || 'Ver perfume' }}</a>
              <button class="btn btn-pill white" [disabled]="enviando()" (click)="agregar(b.productoId)">Agregar al carrito</button>
            </div>
            <p class="hint">Decant de {{ destacado }} ml · el más vendido</p>
          }
        </div>
      }

      @if (paneles().length > 1) {
        <div class="dots">
          @for (p of paneles(); track p.id; let i = $index) {
            <button [class.on]="i === idx()" (click)="ir(i)" [attr.aria-label]="'Ver campaña ' + (i + 1)"></button>
          }
        </div>
      }
      @if (pedirPermiso()) { <button class="tilt" (click)="activarInclinacion()">Inclina tu celular ✦</button> }
    </section>`,
  styles: [`
    :host{display:block;margin-top:calc(-1 * var(--hdr-total))}
    .hero{position:relative;overflow:hidden;height:min(88vh,760px);min-height:560px;background:#ECEBE8;padding-top:var(--hdr-total)}
    .word{position:absolute;left:0;right:0;top:calc(var(--hdr-total) + 4%);margin:0;text-align:center;font-family:'Anton',Impact,sans-serif;font-weight:400;
      line-height:.9;letter-spacing:-.01em;text-transform:uppercase;color:#111;
      transform:translate(calc(var(--px) * -10px), calc(var(--py) * -6px));transition:transform .5s cubic-bezier(.2,.8,.2,1);
      animation:up .9s cubic-bezier(.2,.8,.2,1) both}
    .ruinas{position:absolute;left:50%;bottom:0;width:min(1500px,130%);max-width:none;
      transform:translate(calc(-50% + var(--px) * 16px), calc(var(--py) * 8px));transition:transform .5s cubic-bezier(.2,.8,.2,1);
      filter:grayscale(1);animation:fade 1.2s .2s ease both}
    .frasco{position:absolute;left:50%;bottom:6%;height:80%;
      transform:translate(calc(-50% + var(--px) * 34px), calc(var(--py) * 18px)) rotate(calc(-8deg + var(--px) * 4deg));
      transition:transform .5s cubic-bezier(.2,.8,.2,1)}
    .frasco img{height:100%;width:auto;object-fit:contain;filter:drop-shadow(0 30px 30px rgba(0,0,0,.28));animation:drop 1s .45s cubic-bezier(.3,1.3,.5,1) both, float 6s 1.6s ease-in-out infinite}
    .info{position:absolute;left:0;right:0;bottom:7%;display:flex;flex-direction:column;align-items:flex-start;gap:12px;pointer-events:none}
    .info>*{pointer-events:auto}
    .acts{display:flex;gap:10px;flex-wrap:wrap}
    .white{background:#fff;color:#111;border-color:#fff} .white:hover{background:#F4F4F2}
    .hint{margin:0;font-size:12px;color:#444}
    .dots{position:absolute;right:40px;bottom:7%;display:flex;gap:8px}
    .dots button{width:9px;height:9px;border-radius:50%;border:1px solid #111;background:transparent;cursor:pointer;padding:0}
    .dots button.on{background:#111}
    .tilt{position:absolute;top:calc(var(--hdr-total) + 12px);right:16px;border:0;border-radius:999px;background:rgba(255,255,255,.8);padding:8px 12px;font:500 12px Inter,sans-serif}
    @keyframes up{from{opacity:0;transform:translateY(40px)}}
    @keyframes fade{from{opacity:0}}
    @keyframes drop{from{opacity:0;transform:translateY(-60px)}}
    @keyframes float{50%{transform:translateY(-10px)}}
    @media(max-width:759px){
     .ruinas{width:200%;bottom:0}
      .hero{height:auto;min-height:640px}
      .frasco{height:56%;bottom:24%}
      .info{bottom:5%;align-items:stretch} .acts{display:grid;grid-template-columns:1fr 1fr}
      .dots{right:20px;bottom:auto;top:calc(var(--hdr-total) + 14px)}
    }
    @media(prefers-reduced-motion:reduce){.word,.ruinas,.frasco,.frasco img{animation:none;transition:none}}
  `],
})
export class Hero implements OnInit {
  readonly tienda = inject(TiendaService);
  private carrito = inject(CarritoService);
  private fly = inject(FlyService);
  private toast = inject(ToastService);
  private destroyRef = inject(DestroyRef);
  private frasco = viewChild<ElementRef<HTMLImageElement>>('frasco');

  readonly paneles = input.required<BannerPanel[]>();
  readonly idx = signal(0);
  readonly actual = computed(() => [...this.paneles()].sort((a, b) => a.orden - b.orden)[this.idx()] ?? this.paneles()[0]);
  /** El título ocupa casi todo el ancho sin importar su largo */
  readonly tamano = computed(() => Math.min(19, 160 / Math.max(6, (this.actual()?.titulo ?? '').length)));
  readonly px = signal(0);
  readonly py = signal(0);
  readonly pedirPermiso = signal(false);
  readonly enviando = signal(false);
  readonly destacado = ML_DESTACADO;
  private timer?: ReturnType<typeof setInterval>;

  ngOnInit() {
    this.programar();
    this.destroyRef.onDestroy(() => clearInterval(this.timer));
    if (typeof DeviceOrientationEvent === 'undefined') return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const req = (DeviceOrientationEvent as any).requestPermission;
    if (typeof req === 'function') this.pedirPermiso.set(true); // iPhone
    else this.escucharInclinacion();
  }

  private programar() {
    clearInterval(this.timer);
    if (this.paneles().length > 1) this.timer = setInterval(() => this.idx.update(i => (i + 1) % this.paneles().length), 8000);
  }
  ir(i: number) { this.idx.set(i); this.programar(); }

  mover(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.px.set(limitar(((e.clientX - r.left) / r.width) * 2 - 1));
    this.py.set(limitar(((e.clientY - r.top) / r.height) * 2 - 1));
  }
  centrar() { this.px.set(0); this.py.set(0); }

  activarInclinacion() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (DeviceOrientationEvent as any).requestPermission()
      .then((r: string) => { if (r === 'granted') this.escucharInclinacion(); })
      .finally(() => this.pedirPermiso.set(false));
  }
  private escucharInclinacion() {
    const fn = (e: DeviceOrientationEvent) => {
      this.px.set(limitar((e.gamma ?? 0) / 25));
      this.py.set(limitar(((e.beta ?? 45) - 45) / 25));
    };
    window.addEventListener('deviceorientation', fn);
    this.destroyRef.onDestroy(() => window.removeEventListener('deviceorientation', fn));
  }

  agregar(productoId: number) {
    this.enviando.set(true);
    this.carrito.agregarProducto(productoId, ML_DESTACADO).subscribe({
      next: () => { this.enviando.set(false); this.fly.volar(this.frasco()?.nativeElement).then(() => this.carrito.abierto.set(true)); },
      error: (e: Error) => { this.enviando.set(false); this.toast.show(e.message, 'err'); },
    });
  }
}