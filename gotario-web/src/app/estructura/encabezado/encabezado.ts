import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';
import { CarritoService } from '../../core/carrito.service';
import { FlyService } from '../../core/vuelo.service';
import { Icon } from '../../compartido/icono/icono';

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.clear]': 'transparente()', '(window:scroll)': 'onScroll()' },
  templateUrl: './encabezado.html',
  styleUrl: './encabezado.scss',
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
    filter((e): e is NavigationEnd => e instanceof NavigationEnd), map(e => e.urlAfterRedirects.split('?')[0])), { initialValue: this.router.url.split('?')[0] });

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
