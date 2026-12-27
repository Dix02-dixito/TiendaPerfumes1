import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CarritoService } from './core/carrito.service';
import { TiendaService } from './core/tienda.service';
import { Header } from './layout/header';
import { CartDrawer } from './layout/cart-drawer';
import { Footer } from './layout/footer';
import { ToastHost } from './layout/toast-host';
import { MoneyPipe } from './shared/money.pipe';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Header, CartDrawer, Footer, ToastHost, MoneyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ship-bar">Envío <b>gratis</b> en Lima desde {{ tienda.config().envioGratisDesde | money }} · Contra entrega en puntos de Lima · Provincias por Shalom</div>
    <app-header />
    <main id="main"><router-outlet /></main>
    <app-footer />
    <app-cart-drawer />
    <app-toast-host />`,
  styles: [`
    .ship-bar{background:#111;color:#fff;text-align:center;font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:8px 16px}
    .ship-bar b{color:#D9808C;font-weight:500}
    @media(max-width:759px){.ship-bar{font-size:10px;letter-spacing:.04em}}
  `],
})
export class App implements OnInit {
  readonly tienda = inject(TiendaService);
  private carrito = inject(CarritoService);

  ngOnInit() {
    this.tienda.cargarConfig().subscribe({ error: () => {} });
    this.carrito.cargar().subscribe({ error: () => {} }); // recupera la bolsa de la sesión
  }
}