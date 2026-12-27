import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { CarritoService } from '../core/carrito.service';
import { FlyService } from '../core/fly.service';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.clear]': 'transparente()', '(window:scroll)': 'onScroll()' },
  template: `
    <header class="hdr">
      <div class="wrap in">
        <button class="ib only-m" (click)="menu.set(true)" aria-label="Abrir menú"><app-icon name="menu" /></button>
        <a routerLink="/" class="logo" aria-label="Gotario, inicio"><app-icon name="drop" class="drop" />gotario</a>
        <nav class="nav only-d" aria-label="Principal">
          @for (l of links; track l.path) {
            <a [routerLink]="l.path" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: l.path === '/' }">{{ l.label }}</a>
          }
        </nav>
        <form class="search only-d" role="search" (submit)="buscar($event, q.value)">
          <app-icon name="search" /><input #q type="search" placeholder="Buscar perfume o marca" aria-label="Buscar perfume o marca">
        </form>
        <div class="acts">
          <a routerLink="/admin" class="ib" aria-label="Mi cuenta"><app-icon name="user" /></a>
          <button #bolsa class="ib bag" [class.opening]="fly.volando()" [class.bump]="rebote()"
                  (click)="carrito.abierto.set(true)" [attr.aria-label]="'Abrir bolsa, ' + carrito.unidades() + ' productos'">
            <app-icon name="bag" />
            @if (carrito.unidades()) { <span class="badge">{{ carrito.unidades() }}</span> }
          </button>
        </div>
      </div>
      <form class="wrap search m only-m" role="search" (submit)="buscar($event, qm.value)">
        <app-icon name="search" /><input #qm type="search" placeholder="Buscar perfume o marca" aria-label="Buscar perfume o marca">
      </form>
    </header>

    @if (menu()) {
      <div class="scrim" (click)="menu.set(false)"></div>
      <aside class="mmenu" aria-label="Menú">
        <button class="ib close" (click)="menu.set(false)" aria-label="Cerrar menú"><app-icon name="x" /></button>
        @for (l of links; track l.path) { <a [routerLink]="l.path" (click)="menu.set(false)">{{ l.label }}</a> }
        <a routerLink="/admin" (click)="menu.set(false)">Mi cuenta</a>
      </aside>
    }`,
  styles: [`
    :host{position:sticky;top:0;z-index:50;display:block}
    .hdr{background:#fff;box-shadow:0 1px 0 #E3E3E0;transition:background .35s,box-shadow .35s}
    :host(.clear) .hdr{background:transparent;box-shadow:none}
    .in{display:flex;align-items:center;gap:28px;height:var(--hdr-h)}
    .logo{display:flex;align-items:center;gap:6px;font:600 30px/1 'Cormorant Garamond',Georgia,serif;text-decoration:none;color:#111}
    .drop{width:16px;height:18px;color:#8A1C2C}
    .nav{display:flex;gap:4px}
    .nav a{padding:8px 10px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;text-decoration:none;color:#111;border-bottom:2px solid transparent}
    .nav a.on{border-bottom-color:#8A1C2C}
    .search{position:relative;display:flex;align-items:center;flex:1;max-width:300px;margin-left:auto}
    .search app-icon{position:absolute;left:12px;width:16px;height:16px;color:#6B6B6B}
    .search input{width:100%;padding:11px 12px 11px 38px;border:0;border-radius:999px;background:#F4F4F2;font:inherit}
    :host(.clear) .search input{background:rgba(255,255,255,.65);backdrop-filter:blur(6px)}
    .search.m{max-width:none;margin:0 auto 10px}
    .acts{display:flex;gap:4px}
    .ib{position:relative;display:grid;place-items:center;width:40px;height:40px;border:0;background:none;color:#111;cursor:pointer}
    .badge{position:absolute;top:3px;right:1px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#111;color:#fff;font:600 10px/18px Inter,sans-serif}
    .bag app-icon{transition:transform .3s,color .3s}
    .bag.opening app-icon{transform:scale(1.2);color:#8A1C2C}
    .bag.bump .badge{animation:pop .45s cubic-bezier(.3,1.6,.5,1)}
    @keyframes pop{40%{transform:scale(1.5)}}
    .scrim{position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:60}
    .mmenu{position:fixed;inset:0 auto 0 0;width:min(84vw,320px);background:#fff;z-index:61;display:flex;flex-direction:column;padding:64px 24px;animation:in .3s ease}
    .mmenu a{padding:12px 0;font:500 26px/1.1 'Cormorant Garamond',Georgia,serif;text-decoration:none;color:#111;border-bottom:1px solid #E3E3E0}
    .close{position:absolute;top:12px;right:12px}
    @keyframes in{from{transform:translateX(-100%)}}
    @media(max-width:759px){.in{gap:8px}.logo{font-size:26px;margin-right:auto}}
  `],
})
export class Header implements AfterViewInit {
  readonly carrito = inject(CarritoService);
  readonly fly = inject(FlyService);
  private router = inject(Router);
  private bolsa = viewChild.required<ElementRef<HTMLElement>>('bolsa');

  readonly links = [
    { path: '/', label: 'Inicio' }, { path: '/catalogo', label: 'Catálogo' }, { path: '/promociones', label: 'Promociones' },
    { path: '/arma-tu-pack', label: 'Arma tu pack' }, { path: '/contacto', label: 'Contacto' },
  ];
  readonly menu = signal(false);
  readonly rebote = signal(false);
  private bajado = signal(false);
  private url = toSignal(this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd), map(e => e.urlAfterRedirects.split('?')[0])), { initialValue: '/' });

  /** Transparente solo arriba del todo en Inicio, fundido con el banner */
  readonly transparente = computed(() => this.url() === '/' && !this.bajado() && !this.menu());

  constructor() {
    effect(() => {
      if (!this.fly.llegada()) return;
      this.rebote.set(true);
      setTimeout(() => this.rebote.set(false), 450);
    });
  }
  ngAfterViewInit() { this.fly.registrar(this.bolsa().nativeElement); }
  onScroll() { this.bajado.set(window.scrollY > 8); }
  buscar(e: Event, q: string) {
    e.preventDefault();
    this.router.navigate(['/catalogo'], { queryParams: q.trim() ? { q: q.trim() } : {} });
  }
}