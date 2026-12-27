import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, catchError } from 'rxjs';
import { Inicio, MarcaDto, Novedad, Perfume } from '../core/api.models';
import { TiendaService } from '../core/tienda.service';
import { Hero } from '../home/hero';
import { BrandMarquee } from '../home/brand-marquee';
import { ProductCard } from '../shared/product-card';
import { PackCard } from '../shared/pack-card';
import { MoneyPipe } from '../shared/money.pipe';
import { Reveal } from '../shared/reveal';

/** AJUSTA: parámetro del catálogo para la familia olfativa (tu API acepta ocasion y estilo) */
const FAMILIAS = [
  { nombre: 'Verano', img: 'img/familias/verano.jpg', color: '#DCE6E4' },
  { nombre: 'Invierno', img: 'img/familias/invierno.jpg', color: '#D9D9DC' },
  { nombre: 'Dulce', img: 'img/familias/dulce.jpg', color: '#EFE4D6' },
  { nombre: 'Amaderado', img: 'img/familias/amaderado.jpg', color: '#DCD3C8' },
];

const desde = (p: Perfume) => {
  const precios = p.presentaciones.filter(x => x.stock > 0).map(x => x.precioFinal);
  return precios.length ? Math.min(...precios) : null;
};

@Component({
  selector: 'app-home',
  imports: [RouterLink, Hero, BrandMarquee, ProductCard, PackCard, MoneyPipe, Reveal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (estado()) {
      @case ('cargando') {
        <div class="skel hero-skel"></div>
        <div class="wrap grid4" style="margin-top:48px">@for (i of [1,2,3,4]; track i) { <div class="skel" style="aspect-ratio:1"></div> }</div>
      }
      @case ('error') {
        <div class="wrap state">
          <h2>No pudimos cargar la tienda</h2>
          <p class="muted">Revisa tu conexión e inténtalo de nuevo.</p>
          <button class="btn btn-ink btn-pill" (click)="cargar()">Reintentar</button>
        </div>
      }
      @default {
        @if (d(); as d) {
          @if (d.banner.length) { <app-hero [paneles]="d.banner" /> }
          <app-brand-marquee [marcas]="marcas()" />

          <!-- Nuevos ingresos -->
          @if (principal(); as n) {
            <section class="wrap sec" appReveal>
              <div class="sec-head"><h2>Nuevos ingresos</h2><a routerLink="/catalogo">Ver catálogo</a></div>
              <div class="news">
                <a class="lead" [routerLink]="['/perfume', n.producto.id]">
                  <span class="lead-ph"><img [src]="tienda.imagen(n.imagenId ?? n.producto.imagenId)" [alt]="n.producto.nombre"></span>
                  @if (n.favorito) { <span class="tag tag-acc fav">Favorito de los clientes</span> }
                  <span class="brand">{{ n.producto.marca.nombre }}</span>
                  <span class="lead-name">{{ n.producto.nombre }}</span>
                  @if (n.textoPortada) { <span class="muted">{{ n.textoPortada }}</span> }
                </a>
                <div class="mini">
                  @for (m of resto(); track m.producto.id) {
                    <a class="mini-card" [routerLink]="['/perfume', m.producto.id]">
                      <span class="mini-ph"><img [src]="tienda.imagen(m.producto.imagenId)" [alt]="m.producto.nombre" loading="lazy"></span>
                      <span class="brand">{{ m.producto.marca.nombre }}</span>
                      <span class="mini-name">{{ m.producto.nombre }}</span>
                      @if (precioDesde(m.producto); as p) { <span class="small">Desde {{ p | money }}</span> }
                    </a>
                  }
                </div>
              </div>
            </section>
          }

          <!-- Beneficios -->
          <section class="wrap sec" appReveal>
            <ul class="perks">
              <li><b>100% originales</b><span>Decantados del frasco auténtico</span></li>
              <li><b>Prueba antes del frasco</b><span>En 3, 5 o 10 ml</span></li>
              <li><b>Ideal para viajar</b><span>Atomizador de bolsillo</span></li>
              <li><b>Envío gratis</b><span>En Lima desde {{ tienda.config().envioGratisDesde | money }}</span></li>
            </ul>
          </section>

          <!-- Destacados: una sola fila de 4 -->
          @if (d.destacados.length) {
            <section class="wrap sec" appReveal>
              <div class="sec-head"><h2>Perfumes destacados</h2><a routerLink="/catalogo">Ver todos</a></div>
              <div class="grid4">@for (p of d.destacados.slice(0, 4); track p.id) { <app-product-card [perfume]="p" /> }</div>
            </section>
          }

          <!-- Familias olfativas -->
          <section class="wrap sec" appReveal>
            <div class="sec-head"><h2>¿A qué quieres oler hoy?</h2></div>
            <div class="fams">
              @for (f of familias; track f.nombre) {
                <a class="fam" [style.background]="f.color" [routerLink]="['/catalogo']" [queryParams]="{ estilo: f.nombre }">
                  <img [src]="f.img" alt="" loading="lazy" (error)="$any($event.target).hidden = true">
                  <span class="fam-txt"><b>{{ f.nombre }}</b><small>Descubrir →</small></span>
                </a>
              }
            </div>
          </section>

          <!-- Bloque de descuento -->
          @if (d.descuentoMaximo > 0) {
            <section class="sec" appReveal>
              <div class="dark">
                <div class="wrap dark-in">
                  <p class="eyebrow light">Arma tu pack</p>
                  <h2>Hasta {{ d.descuentoMaximo }}% menos eligiendo tres o más perfumes</h2>
                  <a class="btn btn-pill white" routerLink="/arma-tu-pack">Armar mi pack</a>
                </div>
              </div>
            </section>
          }

          <!-- Packs -->
          @if (d.packs.length) {
            <section class="wrap sec" appReveal>
              <div class="sec-head"><h2>Packs listos</h2><a routerLink="/promociones">Ver todas</a></div>
              <div class="packs">@for (p of d.packs.slice(0, 3); track p.id) { <app-pack-card [pack]="p" /> }</div>
            </section>
          }

          <!-- Servicios -->
          <section class="wrap sec" appReveal>
            <ul class="svc">
              <li><b>Delivery Lima</b><span>Te lo llevamos a tu dirección.</span></li>
              <li><b>Contra entrega</b><span>Pagas al recoger en un punto de Lima.</span></li>
              <li><b>Provincias por Shalom</b><span>Recoges en la agencia que elijas.</span></li>
            </ul>
          </section>
        }
      }
    }`,
  styles: [`
    .hero-skel{height:min(88vh,760px);border-radius:0;margin-top:calc(-1 * var(--hdr-total))}
    .state{min-height:50vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center}
    .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:24px}
    .brand{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#6B6B6B}
    a{text-decoration:none;color:inherit}

    .news{display:grid;grid-template-columns:1.15fr 1fr;gap:24px;align-items:start}
    .lead{position:relative;display:flex;flex-direction:column;gap:4px}
    .lead-ph{display:block;aspect-ratio:1200/930;border-radius:22px;overflow:hidden;background:#F4F4F2;margin-bottom:12px}
    .lead-ph img{width:100%;height:100%;object-fit:cover;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
    .lead:hover .lead-ph img{transform:scale(1.03)}
    .fav{position:absolute;top:14px;left:14px}
    .lead-name{font:500 34px/1.05 'Cormorant Garamond',Georgia,serif}
    .mini{display:grid;grid-template-columns:1fr 1fr;gap:20px}
    .mini-card{display:flex;flex-direction:column;gap:3px}
    .mini-ph{display:flex;align-items:center;justify-content:center;aspect-ratio:1;border-radius:18px;background:#F4F4F2;margin-bottom:8px}
    .mini-ph img{max-height:74%;max-width:58%;object-fit:contain;transition:transform .4s}
    .mini-card:hover .mini-ph img{transform:translateY(-5px)}
    .mini-name{font:500 20px/1.1 'Cormorant Garamond',Georgia,serif}

    .perks,.svc{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:24px;border-block:1px solid #E3E3E0;padding-block:24px}
    .svc{grid-template-columns:repeat(3,1fr)}
    .perks li,.svc li{display:flex;flex-direction:column;gap:2px;font-size:13px;color:#6B6B6B}
    .perks b,.svc b{font:500 20px/1.1 'Cormorant Garamond',Georgia,serif;color:#111}

    .fams{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
    .fam{position:relative;display:block;aspect-ratio:3/4;border-radius:20px;overflow:hidden}
    .fam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .8s cubic-bezier(.2,.8,.2,1)}
    .fam:hover img{transform:scale(1.06)}
    .fam-txt{position:absolute;left:18px;bottom:16px;display:flex;flex-direction:column;color:#fff;text-shadow:0 1px 12px rgba(0,0,0,.35)}
    .fam-txt b{font:500 30px/1 'Cormorant Garamond',Georgia,serif} .fam-txt small{font-size:12px;letter-spacing:.1em}
    .fam img[hidden] ~ .fam-txt{color:#111;text-shadow:none}

    .dark{background:#111;color:#fff}
    .dark-in{display:flex;flex-direction:column;align-items:flex-start;gap:16px;padding-block:64px}
    .dark h2{font-size:clamp(32px,4.4vw,54px);max-width:18ch}
    .light{color:#D9808C}
    .white{background:#fff;color:#111;border-color:#fff}

    .packs{display:grid;grid-template-columns:repeat(3,1fr);gap:28px}

    @media(max-width:759px){
      .grid4{grid-template-columns:1fr 1fr;gap:14px 12px}
      .news{grid-template-columns:1fr}
      .mini{gap:14px 12px}
      .perks{grid-template-columns:1fr 1fr}
      .svc{grid-template-columns:1fr}
      .fams{grid-template-columns:1fr 1fr;gap:12px}
      .packs{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:16px;margin-inline:-20px;padding-inline:20px}
      .packs app-pack-card{flex:0 0 82%;scroll-snap-align:center}
    }
  `],
})
export class Home implements OnInit {
  readonly tienda = inject(TiendaService);
  readonly familias = FAMILIAS;

  readonly d = signal<Inicio | null>(null);
  readonly marcas = signal<MarcaDto[]>([]);
  readonly estado = signal<'cargando' | 'listo' | 'error'>('cargando');

  private novedades = computed<Novedad[]>(() => [...(this.d()?.novedades ?? [])].sort((a, b) => a.posicion - b.posicion));
  readonly principal = computed(() => this.novedades().find(n => n.favorito) ?? this.novedades()[0]);
  readonly resto = computed(() => this.novedades().filter(n => n !== this.principal()).slice(0, 4));

  ngOnInit() { this.cargar(); }

  cargar() {
    this.estado.set('cargando');
    forkJoin({
      inicio: this.tienda.inicio(),
      marcas: this.tienda.marcas().pipe(catchError(() => of([] as MarcaDto[]))), // sin marcas, el Inicio igual carga
    }).subscribe({
      next: r => { this.d.set(r.inicio); this.marcas.set(r.marcas); this.estado.set('listo'); },
      error: () => this.estado.set('error'),
    });
  }

  precioDesde(p: Perfume) { return desde(p); }
}